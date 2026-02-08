import { Component, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SupabaseService } from '../../core/services/supabase.service';
import { NgChartsModule } from 'ng2-charts';
import { ChartConfiguration, ChartData, ChartType } from 'chart.js';
import { RouterLink } from '@angular/router';

interface DashboardStats {
    totalProducts: number;
    lowStockProducts: number;
    totalMovementsToday: number;
    stockValue: number;
}

interface LowStockProduct {
    id: string;
    name: string;
    sku: string;
    current_stock: number;
    min_stock_threshold: number;
}

interface RecentMovement {
    id: string;
    type: 'IN' | 'OUT';
    quantity: number;
    created_at: string;
    product: { name: string } | any; // Allow loose typing for Supabase return
    user: { full_name: string } | any;
}

@Component({
    selector: 'app-dashboard',
    standalone: true,
    imports: [CommonModule, NgChartsModule, RouterLink],
    templateUrl: './dashboard.component.html',
    styleUrl: './dashboard.component.css'
})
export class DashboardComponent implements OnInit {
    stats: DashboardStats = {
        totalProducts: 0,
        lowStockProducts: 0,
        totalMovementsToday: 0,
        stockValue: 0
    };
    lowStockProducts: LowStockProduct[] = [];
    recentMovements: RecentMovement[] = [];
    isLoading = true;

    today = new Date();

    // Chart Data
    public lineChartData: ChartConfiguration['data'] = {
        datasets: [],
        labels: []
    };
    public lineChartOptions: ChartConfiguration['options'] = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: { display: false }
        },
        elements: {
            line: { tension: 0.4 },
            point: { radius: 2 }
        },
        scales: {
            y: { beginAtZero: true, grid: { color: '#f1f5f9' } },
            x: { grid: { display: false } }
        }
    };

    public doughnutChartData: ChartData<'doughnut'> = {
        labels: [],
        datasets: [{ data: [], backgroundColor: ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'] }]
    };

    // Fix cutout type error by casting or using 'any' for specific option that TS misses
    public doughnutChartOptions: ChartConfiguration['options'] = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: { position: 'bottom', labels: { usePointStyle: true, padding: 20 } }
        },
        cutout: '75%'
    } as any;

    constructor(private supabase: SupabaseService) { }

    async ngOnInit() {
        await this.loadDashboardData();
    }

    async loadDashboardData() {
        this.isLoading = true;
        try {
            const todayStr = new Date().toISOString().split('T')[0];

            // 1. Stats Counters
            // Fetch products to calculate exact stats (Client-side filtering for flexibility)
            const { data: allProducts, count: totalProducts } = await this.supabase.supabase
                .from('products')
                .select('id, name, sku, current_stock, min_stock_threshold', { count: 'exact' });

            // Filter for low stock (Real logic: stock <= threshold)
            const lowStock = (allProducts || []).filter(p => p.current_stock <= p.min_stock_threshold);

            // Sort by most critical (lowest stock)
            lowStock.sort((a, b) => a.current_stock - b.current_stock);

            const lowStockCount = lowStock.length;
            const lowStockDisplay = lowStock.slice(0, 5);

            // Movements today
            const { count: movementsToday } = await this.supabase.supabase
                .from('stock_movements')
                .select('*', { count: 'exact', head: true })
                .gte('created_at', todayStr);

            // 2. Recent Movements (Activity Feed)
            const { data: recent, error: recentError } = await this.supabase.supabase
                .from('stock_movements')
                .select('id, type, quantity, created_at, product:products(name), user:profiles(full_name)')
                .order('created_at', { ascending: false })
                .limit(5);

            if (recentError) console.error(recentError);

            this.stats = {
                totalProducts: totalProducts || 0,
                lowStockProducts: lowStockCount,
                totalMovementsToday: movementsToday || 0,
                stockValue: 0
            };
            this.lowStockProducts = lowStockDisplay || [];

            // Map to fix Array vs Object issue from Supabase
            this.recentMovements = (recent || []).map((m: any) => ({
                ...m,
                product: Array.isArray(m.product) ? m.product[0] : m.product,
                user: Array.isArray(m.user) ? m.user[0] : m.user
            }));

            // 3. Prepare Charts
            await this.prepareCharts();

        } catch (error) {
            console.error('Error loading dashboard:', error);
        } finally {
            this.isLoading = false;
        }
    }

    async prepareCharts() {
        // Doughnut: Category Distribution
        const { data: products } = await this.supabase.supabase
            .from('products')
            .select('category:categories(name)');

        if (products) {
            const categoryCounts: { [key: string]: number } = {};
            products.forEach((p: any) => {
                // Handle category array/object ambiguity
                const catData = Array.isArray(p.category) ? p.category[0] : p.category;
                const catName = catData?.name || 'Non classé';
                categoryCounts[catName] = (categoryCounts[catName] || 0) + 1;
            });

            this.doughnutChartData = {
                labels: Object.keys(categoryCounts),
                datasets: [{
                    data: Object.values(categoryCounts),
                    backgroundColor: ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4'],
                    borderWidth: 0,
                    hoverOffset: 4
                }]
            };
        }

        // Line Chart: Movements per day (Last 7 days)
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

        const { data: movements } = await this.supabase.supabase
            .from('stock_movements')
            .select('created_at, type')
            .gte('created_at', sevenDaysAgo.toISOString());

        if (movements) {
            const days = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
            const labels: string[] = [];
            const dataIn: number[] = [];
            const dataOut: number[] = [];

            // Initialize last 7 days
            for (let i = 6; i >= 0; i--) {
                const d = new Date();
                d.setDate(d.getDate() - i);
                labels.push(days[d.getDay()]); // e.g. "Lun"

                // Count for this day
                const dayStr = d.toISOString().split('T')[0];
                const movesOnDay = movements.filter(m => m.created_at.startsWith(dayStr));

                dataIn.push(movesOnDay.filter(m => m.type === 'IN').length);
                dataOut.push(movesOnDay.filter(m => m.type === 'OUT').length);
            }

            this.lineChartData = {
                labels: labels,
                datasets: [
                    {
                        data: dataIn,
                        label: 'Entrées',
                        borderColor: '#10b981',
                        backgroundColor: 'rgba(16, 185, 129, 0.1)',
                        fill: true,
                    },
                    {
                        data: dataOut,
                        label: 'Sorties',
                        borderColor: '#ef4444',
                        backgroundColor: 'rgba(239, 68, 68, 0.1)',
                        fill: true,
                    }
                ]
            };
        }
    }
}
