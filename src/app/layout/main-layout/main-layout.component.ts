import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

@Component({
    selector: 'app-main-layout',
    standalone: true,
    imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
    templateUrl: './main-layout.component.html',
    styleUrl: './main-layout.component.css'
})
export class MainLayoutComponent {
    isSidebarOpen = true;

    navItems = [
        { path: '/dashboard', label: 'Tableau de bord', icon: 'dashboard' },
        { path: '/products', label: 'Produits', icon: 'inventory' },
        { path: '/categories', label: 'Catégories', icon: 'category' },
        { path: '/stock', label: 'Mouvements', icon: 'swap_horiz' },
        { path: '/users', label: 'Utilisateurs', icon: 'people' },
        { path: '/settings', label: 'Paramètres', icon: 'settings' }
    ];

    constructor(private authService: AuthService) { }

    toggleSidebar() {
        this.isSidebarOpen = !this.isSidebarOpen;
    }

    async logout() {
        await this.authService.signOut();
    }
}
