import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SupabaseService } from '../../core/services/supabase.service';
import { Category } from '../../core/models/category.model';

@Component({
    selector: 'app-categories',
    standalone: true,
    imports: [CommonModule, FormsModule],
    templateUrl: './categories.component.html',
    styleUrl: './categories.component.css'
})
export class CategoriesComponent implements OnInit {
    categories: Category[] = [];
    newCategoryName = '';
    isLoading = true;

    editingCategoryId: string | null = null;

    constructor(private supabase: SupabaseService) { }

    async ngOnInit() {
        await this.loadCategories();
    }

    async loadCategories() {
        this.isLoading = true;
        try {
            const { data, error } = await this.supabase.supabase
                .from('categories')
                .select('*')
                .order('name');

            if (error) throw error;
            this.categories = data || [];
        } catch (error) {
            console.error('Error loading categories:', error);
        } finally {
            this.isLoading = false;
        }
    }

    async saveCategory() {
        if (!this.newCategoryName.trim()) return;

        try {
            if (this.editingCategoryId) {
                // Update
                const { error } = await this.supabase.supabase
                    .from('categories')
                    .update({ name: this.newCategoryName.trim() })
                    .eq('id', this.editingCategoryId);
                if (error) throw error;
            } else {
                // Create
                const { error } = await this.supabase.supabase
                    .from('categories')
                    .insert([{ name: this.newCategoryName.trim() }]);
                if (error) throw error;
            }

            this.resetForm();
            await this.loadCategories();
        } catch (error) {
            console.error('Error saving category:', error);
            alert('Erreur lors de la sauvegarde.');
        }
    }

    startEditing(category: Category) {
        this.newCategoryName = category.name;
        this.editingCategoryId = category.id;
    }

    cancelEditing() {
        this.resetForm();
    }

    private resetForm() {
        this.newCategoryName = '';
        this.editingCategoryId = null;
    }

    async deleteCategory(id: string) {
        if (!confirm('Êtes-vous sûr ? Supprimer une catégorie peut affecter les produits liés.')) return;

        try {
            const { error } = await this.supabase.supabase
                .from('categories')
                .delete()
                .eq('id', id);

            if (error) throw error;
            await this.loadCategories();
        } catch (error) {
            console.error('Error deleting category:', error);
            alert('Erreur lors de la suppression.');
        }
    }
}
