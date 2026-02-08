import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { SupabaseService } from '../../core/services/supabase.service';
import { AuthService } from '../../core/auth/auth.service';
import { Category } from '../../core/models/category.model';

interface Product {
    id: string;
    sku: string;
    name: string;
    description: string;
    category_id: string; // Changed from category text
    category?: { name: string }; // For display (joined)
    current_stock: number;
    min_stock_threshold: number;
    created_at: string;
}

@Component({
    selector: 'app-products',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, FormsModule],
    templateUrl: './products.component.html',
    styleUrl: './products.component.css'
})
export class ProductsComponent implements OnInit {
    products: Product[] = [];
    categories: Category[] = [];
    isLoading = true;
    showModal = false;
    isEditing = false;
    editingProductId: string | null = null;

    productForm: FormGroup;

    currentUserRole: string | null = null;

    constructor(
        private supabase: SupabaseService,
        private authService: AuthService,
        private fb: FormBuilder
    ) {
        this.productForm = this.fb.group({
            // sku: Auto-generated
            name: ['', [Validators.required]],
            description: [''],
            category_id: ['', [Validators.required]],
            quantity: [0, [Validators.min(0)]], // Initial stock (only for creation)
            min_stock_threshold: [5, [Validators.required, Validators.min(0)]]
        });
    }

    async ngOnInit() {
        await Promise.all([this.loadProducts(), this.loadCategories(), this.loadUserRole()]);
    }

    async loadUserRole() {
        try {
            const user = this.authService.user;
            if (user) {
                const { data } = await this.supabase.supabase
                    .from('profiles')
                    .select('role')
                    .eq('id', user.id)
                    .single();
                this.currentUserRole = data?.role || null;
            }
        } catch (error) {
            console.error('Error loading user role:', error);
        }
    }

    async loadCategories() {
        try {
            const { data, error } = await this.supabase.supabase
                .from('categories')
                .select('*')
                .order('name');

            if (error) throw error;
            this.categories = data || [];
        } catch (error) {
            console.error('Error loading categories:', error);
        }
    }

    // Filter props
    searchQuery = '';
    selectedCategoryId = '';

    get filteredProducts() {
        return this.products.filter(p => {
            const matchesSearch = p.name.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
                p.sku.toLowerCase().includes(this.searchQuery.toLowerCase());
            const matchesCategory = this.selectedCategoryId ? p.category_id === this.selectedCategoryId : true;
            return matchesSearch && matchesCategory;
        });
    }

    async loadProducts() {
        this.isLoading = true;
        try {
            const { data, error } = await this.supabase.supabase
                .from('products')
                .select(`
                    *,
                    category:categories(name)
                `)
                .is('deleted_at', null) // Soft Delete Filter
                .order('created_at', { ascending: false });

            if (error) throw error;
            this.products = data || [];
        } catch (error) {
            console.error('Error loading products:', error);
        } finally {
            this.isLoading = false;
        }
    }

    openModal(product?: Product) {
        this.showModal = true;
        if (product) {
            this.isEditing = true;
            this.editingProductId = product.id;
            this.productForm.patchValue({
                ...product,
                quantity: 0 // Reset quantity for edit (not editable here)
            });
            this.productForm.get('quantity')?.disable(); // Disable quantity in edit mode
        } else {
            this.isEditing = false;
            this.editingProductId = null;
            this.productForm.reset({ min_stock_threshold: 5, quantity: 0 });
            this.productForm.get('quantity')?.enable();
        }
    }

    closeModal() {
        this.showModal = false;
        this.productForm.reset();
    }

    async saveProduct() {
        if (this.productForm.invalid) return;

        const formValue = this.productForm.value;
        // Extract fields meant for product table
        const { quantity, ...productData } = formValue;

        try {
            if (this.isEditing && this.editingProductId) {
                // Remove quantity from update payload just in case (though we extracted it)
                await this.supabase.supabase
                    .from('products')
                    .update(productData)
                    .eq('id', this.editingProductId);
            } else {
                // Create product
                const { data: newProduct, error } = await this.supabase.supabase
                    .from('products')
                    .insert([{ ...productData, current_stock: 0 }]) // Start with 0, let trigger handle movement
                    .select()
                    .single();

                if (error) throw error;

                // Handle initial stock if > 0
                if (quantity > 0 && newProduct) {
                    const userId = this.authService.user?.id;
                    if (userId) {
                        await this.supabase.supabase
                            .from('stock_movements')
                            .insert({
                                product_id: newProduct.id,
                                user_id: userId,
                                type: 'IN',
                                quantity: quantity,
                                description: 'Stock Initial à la création'
                            });
                    }
                }
            }
            this.closeModal();
            await this.loadProducts();
        } catch (error) {
            console.error('Error saving product:', error);
        }
    }

    async deleteProduct(id: string) {
        if (!confirm('Êtes-vous sûr de vouloir supprimer ce produit ? (Il sera archivé)')) return;

        try {
            // Soft Delete
            const { error } = await this.supabase.supabase
                .from('products')
                .update({ deleted_at: new Date() })
                .eq('id', id);

            if (error) throw error;
            await this.loadProducts();
        } catch (error) {
            console.error('Error deleting product:', error);
            alert('Erreur lors de la suppression.');
        }
    }
}
