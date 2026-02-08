import { Injectable } from '@angular/core';
import { SupabaseService } from '../services/supabase.service';

export interface AuditLog {
    id: string;
    created_at: string;
    user_id: string;
    action: string;
    entity: string;
    entity_id: string;
    details: any;
    user?: { full_name: string, email: string }; // Joined
}

export interface SoftDeletedItem {
    id: string;
    name?: string; // Depends on table
    deleted_at: string;
    description?: string;
    table: 'products' | 'categories';
}

@Injectable({
    providedIn: 'root'
})
export class AuditService {

    constructor(private supabase: SupabaseService) { }

    async getAuditLogs(limit = 50) {
        const { data, error } = await this.supabase.supabase
            .from('audit_logs')
            .select(`
                *,
                user:profiles(full_name, email)
            `)
            .order('created_at', { ascending: false })
            .limit(limit);

        if (error) throw error;
        return data as AuditLog[];
    }

    async getTrashItems() {
        const items: SoftDeletedItem[] = [];

        // 1. Get Deleted Products
        const { data: products } = await this.supabase.supabase
            .from('products')
            .select('id, name, deleted_at, description')
            .not('deleted_at', 'is', null);

        if (products) {
            products.forEach((p: any) => items.push({ ...p, table: 'products' }));
        }

        // 2. Get Deleted Categories
        const { data: categories } = await this.supabase.supabase
            .from('categories')
            .select('id, name, deleted_at')
            .not('deleted_at', 'is', null);

        if (categories) {
            categories.forEach((c: any) => items.push({ ...c, table: 'categories' }));
        }

        // Sort by most recently deleted
        return items.sort((a, b) => new Date(b.deleted_at).getTime() - new Date(a.deleted_at).getTime());
    }

    async restoreItem(table: 'products' | 'categories', id: string) {
        const { error } = await this.supabase.supabase
            .from(table)
            .update({ deleted_at: null })
            .eq('id', id);

        if (error) throw error;
    }

    async logEvent(action: string, entity: string, entityId?: string, details?: any) {
        // Use RPC to bypass RLS if needed, or ensuring data integrity
        const { error } = await this.supabase.supabase
            .rpc('log_audit_event', {
                p_action: action,
                p_entity: entity,
                p_entity_id: entityId,
                p_details: details
            });

        if (error) console.error('Failed to log event', error);
    }
}
