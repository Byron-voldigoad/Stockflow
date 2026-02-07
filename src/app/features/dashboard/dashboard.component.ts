import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SupabaseService } from '../../core/services/supabase.service';

interface DashboardStats {
    totalProducts: number;
    lowStockProducts: number;
    totalMovementsToday: number;
}

interface LowStockProduct {
    id: string;
    name: string;
    sku: string;
    current_stock: number;
    min_stock_threshold: number;
}

@Component({
    selector: 'app-dashboard',
    standalone: true,
    imports: [CommonModule],
    templateUrl: './dashboard.component.html',
    styleUrl: './dashboard.component.css'
})
export class DashboardComponent implements OnInit {
    stats: DashboardStats = {
        totalProducts: 0,
        lowStockProducts: 0,
        totalMovementsToday: 0
    };
    lowStockProducts: LowStockProduct[] = [];
    isLoading = true;

    today = new Date();

    constructor(private supabase: SupabaseService) { }

    async ngOnInit() {
        await this.loadDashboardData();
    }

    async loadDashboardData() {
        this.isLoading = true;
        try {
            // Get total products
            const { count: totalProducts } = await this.supabase.supabase
                .from('products')
                .select('*', { count: 'exact', head: true });

            // Get low stock products
            const { data: lowStock, count: lowStockCount } = await this.supabase.supabase
                .from('products')
                .select('id, name, sku, current_stock, min_stock_threshold', { count: 'exact' })
                .lt('current_stock', 'min_stock_threshold');

            // Get today's movements count
            const today = new Date().toISOString().split('T')[0];
            const { count: movementsToday } = await this.supabase.supabase
                .from('stock_movements')
                .select('*', { count: 'exact', head: true })
                .gte('created_at', today);

            this.stats = {
                totalProducts: totalProducts || 0,
                lowStockProducts: lowStockCount || 0,
                totalMovementsToday: movementsToday || 0
            };
            this.lowStockProducts = lowStock || [];
        } catch (error) {
            console.error('Error loading dashboard:', error);
        } finally {
            this.isLoading = false;
        }
    }
}
