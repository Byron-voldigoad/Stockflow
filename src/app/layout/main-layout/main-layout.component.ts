import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { SettingsService, AppSettings } from '../../core/services/settings.service';
import { SupabaseService } from '../../core/services/supabase.service';

@Component({
    selector: 'app-main-layout',
    standalone: true,
    imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
    templateUrl: './main-layout.component.html',
    styleUrl: './main-layout.component.css'
})
export class MainLayoutComponent implements OnInit {
    isSidebarOpen = true;
    settings: AppSettings | null = null;
    userProfile: any = null;

    navItems = [
        { path: '/dashboard', label: 'Tableau de bord', icon: 'dashboard' },
        { path: '/products', label: 'Produits', icon: 'inventory' },
        { path: '/categories', label: 'Catégories', icon: 'category' },
        { path: '/stock', label: 'Mouvements', icon: 'swap_horiz' },
        { path: '/users', label: 'Utilisateurs', icon: 'people' }
    ];

    constructor(
        private authService: AuthService,
        private settingsService: SettingsService,
        private supabase: SupabaseService
    ) { }

    async ngOnInit() {
        this.settingsService.settings$.subscribe(settings => {
            this.settings = settings;
        });

        await this.loadUserProfile();
    }

    async loadUserProfile() {
        try {
            const { data: { user } } = await this.supabase.supabase.auth.getUser();
            if (user) {
                const { data: profile } = await this.supabase.supabase
                    .from('profiles')
                    .select('*')
                    .eq('id', user.id)
                    .single();

                this.userProfile = profile || { email: user.email };

                if (this.userProfile?.role === 'admin') {
                    // Check and add Admin link
                    if (!this.navItems.some(i => i.path === '/admin')) {
                        this.navItems.push({ path: '/admin', label: 'Administration', icon: 'admin_panel_settings' });
                    }
                    // Check and add Settings link
                    if (!this.navItems.some(i => i.path === '/settings')) {
                        this.navItems.push({ path: '/settings', label: 'Paramètres', icon: 'settings' });
                    }
                }
            }
        } catch (error) {
            console.error('Error loading user profile', error);
        }
    }

    toggleSidebar() {
        this.isSidebarOpen = !this.isSidebarOpen;
    }

    async logout() {
        await this.authService.signOut();
    }
}
