import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup } from '@angular/forms';
import { SupabaseService } from '../../core/services/supabase.service';

interface AppSettings {
    app_name: string;
    logo_url: string;
    footer_text: string;
}

@Component({
    selector: 'app-settings',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule],
    templateUrl: './settings.component.html',
    styleUrl: './settings.component.css'
})
export class SettingsComponent implements OnInit {
    settingsForm: FormGroup;
    isLoading = true;
    isSaving = false;
    saveSuccess = false;

    constructor(
        private supabase: SupabaseService,
        private fb: FormBuilder
    ) {
        this.settingsForm = this.fb.group({
            app_name: ['StockFlow'],
            logo_url: [''],
            footer_text: ['']
        });
    }

    async ngOnInit() {
        await this.loadSettings();
    }

    async loadSettings() {
        this.isLoading = true;
        try {
            const { data, error } = await this.supabase.supabase
                .from('app_settings')
                .select('*')
                .single();

            if (error && error.code !== 'PGRST116') throw error;
            if (data) {
                this.settingsForm.patchValue(data);
            }
        } catch (error) {
            console.error('Error loading settings:', error);
        } finally {
            this.isLoading = false;
        }
    }

    async saveSettings() {
        this.isSaving = true;
        this.saveSuccess = false;

        try {
            const settings = this.settingsForm.value;

            const { error } = await this.supabase.supabase
                .from('app_settings')
                .upsert({ id: 1, ...settings });

            if (error) throw error;
            this.saveSuccess = true;
            setTimeout(() => this.saveSuccess = false, 3000);
        } catch (error) {
            console.error('Error saving settings:', error);
        } finally {
            this.isSaving = false;
        }
    }
}
