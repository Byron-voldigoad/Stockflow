import { Injectable } from '@angular/core';
import { BehaviorSubject, firstValueFrom } from 'rxjs';
import { SupabaseService } from './supabase.service';

export interface AppSettings {
    id?: number;
    app_name: string;
    logo_url: string;
    login_title: string;
    login_subtitle: string;
    hero_image_url: string;
    footer_text: string;
}

const DEFAULT_SETTINGS: AppSettings = {
    app_name: 'StockFlow',
    logo_url: '',
    login_title: 'Bienvenue sur StockFlow',
    login_subtitle: 'Gérez votre stock avec élégance et performance.',
    hero_image_url: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=2564&auto=format&fit=crop',
    footer_text: '© 2024 StockFlow. Tous droits réservés.'
};

@Injectable({
    providedIn: 'root'
})
export class SettingsService {
    private settingsSubject = new BehaviorSubject<AppSettings>(DEFAULT_SETTINGS);
    settings$ = this.settingsSubject.asObservable();

    constructor(private supabase: SupabaseService) {
        this.loadSettings();
    }

    async loadSettings() {
        try {
            const { data, error } = await this.supabase.supabase
                .from('app_settings')
                .select('*')
                .single();

            if (error && error.code !== 'PGRST116') {
                console.error('Error loading settings:', error);
                return;
            }

            if (data) {
                this.settingsSubject.next({ ...DEFAULT_SETTINGS, ...data });
            } else {
                // Initialize if empty
                await this.updateSettings(DEFAULT_SETTINGS);
            }
        } catch (err) {
            console.error('Unexpected error loading settings:', err);
        }
    }

    async updateSettings(newSettings: Partial<AppSettings>): Promise<boolean> {
        try {
            const { error } = await this.supabase.supabase
                .from('app_settings')
                .upsert({ id: 1, ...newSettings });

            if (error) throw error;

            const current = this.settingsSubject.value;
            this.settingsSubject.next({ ...current, ...newSettings });
            return true;
        } catch (err) {
            console.error('Error updating settings:', err);
            // Re-throw error to let component handle it (e.g. show toast)
            throw err;
        }
    }

    async uploadImage(file: File, path: string): Promise<string | null> {
        try {
            const fileExt = file.name.split('.').pop();
            const fileName = `${path}-${Date.now()}.${fileExt}`;
            const filePath = `${fileName}`;

            const { error: uploadError } = await this.supabase.supabase.storage
                .from('app-assets')
                .upload(filePath, file);

            if (uploadError) throw uploadError;

            const { data } = this.supabase.supabase.storage
                .from('app-assets')
                .getPublicUrl(filePath);

            return data.publicUrl;
        } catch (error) {
            console.error('Error uploading image:', error);
            return null;
        }
    }

    get currentSettings() {
        return this.settingsSubject.value;
    }
}
