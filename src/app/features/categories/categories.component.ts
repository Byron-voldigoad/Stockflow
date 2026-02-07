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

    async addCategory() {
        if (!this.newCategoryName.trim()) return;

        try {
            const { error } = await this.supabase.supabase
                .from('categories')
                .insert([{ name: this.newCategoryName.trim() }]);

            if (error) throw error;

            this.newCategoryName = '';
            await this.loadCategories();
        } catch (error) {
            console.error('Error adding category:', error);
            alert('Erreur: Impossible d\'ajouter cette catégorie (elle existe peut-être déjà).');
        }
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
