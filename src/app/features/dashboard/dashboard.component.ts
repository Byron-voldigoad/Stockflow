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

            // 3. Prepare Charts (Initial Load)
            await this.prepareDoughnutChart();
            await this.updateLineChart('7d');

        } catch (error) {
            console.error('Error loading dashboard:', error);
        } finally {
            this.isLoading = false;
        }
    }

    async prepareDoughnutChart() {
        // Doughnut: Category Distribution
        const { data: products } = await this.supabase.supabase
            .from('products')
            .select('category:categories(name)');

        if (products) {
            const categoryCounts: { [key: string]: number } = {};
            products.forEach((p: any) => {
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
    }

    currentRange: '7d' | '30d' | '1y' = '7d';

    async updateLineChart(range: '7d' | '30d' | '1y') {
        this.currentRange = range;

        const now = new Date();
        let startDate = new Date();
        let labelFormat: 'day' | 'month' = 'day';

        if (range === '7d') {
            startDate.setDate(now.getDate() - 7);
        } else if (range === '30d') {
            startDate.setDate(now.getDate() - 30);
        } else if (range === '1y') {
            startDate = new Date(now.getFullYear(), 0, 1); // Jan 1st of current year
            labelFormat = 'month';
        }

        const { data: movements } = await this.supabase.supabase
            .from('stock_movements')
            .select('created_at, type')
            .gte('created_at', startDate.toISOString())
            .order('created_at', { ascending: true });

        if (movements) {
            const labels: string[] = [];
            const dataIn: number[] = [];
            const dataOut: number[] = [];

            if (labelFormat === 'day') {
                // Generate labels for each day in range
                const daysCount = range === '7d' ? 7 : 30;
                // We want to show past X days up to today
                for (let i = daysCount - 1; i >= 0; i--) {
                    const d = new Date();
                    d.setDate(d.getDate() - i);
                    const dayLabel = d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' }); // Ven 24
                    labels.push(dayLabel);

                    const dayStr = d.toISOString().split('T')[0];
                    const movesOnDay = movements.filter(m => m.created_at.startsWith(dayStr));

                    dataIn.push(movesOnDay.filter(m => m.type === 'IN').length);
                    dataOut.push(movesOnDay.filter(m => m.type === 'OUT').length);
                }
            } else {
                // Yearly (Monthly aggregation)
                const months = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];
                const currentMonth = now.getMonth();

                // Show months from Jan to current
                for (let i = 0; i <= currentMonth; i++) {
                    labels.push(months[i]);

                    // Filter moves in this month of current year
                    const movesInMonth = movements.filter(m => {
                        const d = new Date(m.created_at);
                        return d.getMonth() === i && d.getFullYear() === now.getFullYear();
                    });

                    dataIn.push(movesInMonth.filter(m => m.type === 'IN').length);
                    dataOut.push(movesInMonth.filter(m => m.type === 'OUT').length);
                }
            }

            this.lineChartData = {
                labels: labels,
                datasets: [
                    {
                        data: dataIn,
                        label: 'Entrées',
                        borderColor: '#10b981', // Emerald 500
                        backgroundColor: 'rgba(16, 185, 129, 0.1)',
                        fill: true,
                        tension: 0.4
                    },
                    {
                        data: dataOut,
                        label: 'Sorties',
                        borderColor: '#ef4444', // Red 500
                        backgroundColor: 'rgba(239, 68, 68, 0.1)',
                        fill: true,
                        tension: 0.4
                    }
                ]
            };
        }
    }
}
