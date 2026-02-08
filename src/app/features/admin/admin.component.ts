import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuditService, AuditLog, SoftDeletedItem } from '../../core/services/audit.service';

@Component({
    selector: 'app-admin',
    standalone: true,
    imports: [CommonModule, FormsModule],
    templateUrl: './admin.component.html',
    styles: []
})
export class AdminComponent implements OnInit {
    activeTab: 'audit' | 'trash' = 'audit';
    auditLogs: AuditLog[] = [];
    trashItems: SoftDeletedItem[] = [];
    isLoading = true;

    // Filters
    searchUser = '';
    filterAction = '';

    constructor(private auditService: AuditService) { }

    async ngOnInit() {
        await this.loadData();
    }

    async loadData() {
        this.isLoading = true;
        try {
            // Apply client-side filtering for simplicity, or server-side if API supports it.
            // AuditService.getAuditLogs could accept params.
            // For now, let's fetch and filter client-side to keep it reactive and simple for < 1000 logs.
            const [logs, trash] = await Promise.all([
                this.auditService.getAuditLogs(100),
                this.auditService.getTrashItems()
            ]);

            this.auditLogs = (logs || []).filter(log => {
                const matchUser = this.searchUser ? log.user?.full_name?.toLowerCase().includes(this.searchUser.toLowerCase()) : true;
                const matchAction = this.filterAction ? log.action === this.filterAction : true;
                return matchUser && matchAction;
            });

            this.trashItems = trash || [];
        } catch (error) {
            console.error('Error loading admin data:', error);
        } finally {
            this.isLoading = false;
        }
    }

    async refresh() {
        await this.loadData();
    }

    // Quick method to clear filters
    resetFilters() {
        this.searchUser = '';
        this.filterAction = '';
        this.loadData();
    }

    async restoreItem(item: SoftDeletedItem) {
        if (!confirm(`Restaurer "${item.name}" ?`)) return;

        try {
            await this.auditService.restoreItem(item.table, item.id);
            await this.loadData(); // Reload lists
        } catch (error) {
            console.error('Error restoring item:', error);
            alert('Erreur lors de la restauration.');
        }
    }
}
