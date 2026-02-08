import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { SupabaseService } from '../../core/services/supabase.service';
import { AuthService } from '../../core/auth/auth.service';

interface StockMovement {
    id: string;
    product_id: string;
    type: 'IN' | 'OUT';
    quantity: number;
    description: string;
    created_at: string;
    products: { name: string; sku: string };
    profiles: { full_name: string; email: string };
}

interface Product {
    id: string;
    name: string;
    sku: string;
    current_stock: number;
}

@Component({
    selector: 'app-stock',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule],
    templateUrl: './stock.component.html',
    styleUrl: './stock.component.css'
})
export class StockComponent implements OnInit {
    movements: StockMovement[] = [];
    products: Product[] = [];
    isLoading = true;
    showModal = false;

    movementForm: FormGroup;

    constructor(
        private supabase: SupabaseService,
        private authService: AuthService,
        private fb: FormBuilder
    ) {
        this.movementForm = this.fb.group({
            product_id: ['', Validators.required],
            type: ['IN', Validators.required],
            quantity: [1, [Validators.required, Validators.min(1)]],
            description: ['']
        });
    }

    async ngOnInit() {
        await Promise.all([this.loadMovements(), this.loadProducts()]);
    }

    async loadMovements() {
        try {
            // Updated query to join profiles (user who made the movement)
            const { data, error } = await this.supabase.supabase
                .from('stock_movements')
                .select('*, products(name, sku), profiles(full_name, email)')
                .order('created_at', { ascending: false })
                .limit(50);

            if (error) throw error;

            // Map data to handle potential single/array discrepancies in joins
            this.movements = (data || []).map((m: any) => ({
                ...m,
                products: Array.isArray(m.products) ? m.products[0] : m.products,
                profiles: Array.isArray(m.profiles) ? m.profiles[0] : m.profiles
            }));

        } catch (error) {
            console.error('Error loading movements:', error);
        } finally {
            this.isLoading = false;
        }
    }

    async loadProducts() {
        const { data } = await this.supabase.supabase
            .from('products')
            .select('id, name, sku, current_stock')
            .order('name');
        this.products = data || [];
    }

    openModal() {
        this.showModal = true;
        this.movementForm.reset({ type: 'IN', quantity: 1 });
    }

    closeModal() {
        this.showModal = false;
    }

    async saveMovement() {
        if (this.movementForm.invalid) return;

        const { product_id, type, quantity, description } = this.movementForm.value;
        const userId = this.authService.user?.id;

        if (!userId) return;

        try {
            const { error } = await this.supabase.supabase
                .from('stock_movements')
                .insert([{ product_id, type, quantity, description, user_id: userId }]);

            if (error) throw error;

            this.closeModal();
            await Promise.all([this.loadMovements(), this.loadProducts()]);
        } catch (error) {
            console.error('Error saving movement:', error);
            alert('Erreur: Stock insuffisant ou erreur serveur');
        }
    }
}
