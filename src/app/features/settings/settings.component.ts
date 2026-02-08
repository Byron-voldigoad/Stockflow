import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup } from '@angular/forms';
import { SettingsService, AppSettings } from '../../core/services/settings.service';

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
    uploadError: string | null = null;
    isUploading = false;

    // Preview URLs
    logoPreview: string | null = null;
    heroPreview: string | null = null;

    constructor(
        private settingsService: SettingsService,
        private fb: FormBuilder
    ) {
        this.settingsForm = this.fb.group({
            app_name: ['StockFlow'],
            logo_url: [''],
            login_title: ['Bienvenue sur StockFlow'],
            login_subtitle: ['Gérez votre stock avec élégance et performance.'],
            hero_image_url: ['https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=2564&auto=format&fit=crop'],
            footer_text: ['© 2024 StockFlow. Tous droits réservés.']
        });
    }

    ngOnInit() {
        this.settingsService.settings$.subscribe(settings => {
            if (settings) {
                this.settingsForm.patchValue(settings);
                this.logoPreview = settings.logo_url;
                this.heroPreview = settings.hero_image_url;
                this.isLoading = false;
            }
        });
    }

    async onFileSelected(event: any, type: 'logo' | 'hero') {
        const file = event.target.files[0];
        if (!file) return;

        this.isUploading = true;
        this.uploadError = null;

        try {
            // Show optimistic preview
            const reader = new FileReader();
            reader.onload = (e: any) => {
                if (type === 'logo') this.logoPreview = e.target.result;
                else this.heroPreview = e.target.result;
            };
            reader.readAsDataURL(file);

            // Upload
            const publicUrl = await this.settingsService.uploadImage(file, type);

            if (publicUrl) {
                if (type === 'logo') {
                    this.settingsForm.patchValue({ logo_url: publicUrl });
                } else {
                    this.settingsForm.patchValue({ hero_image_url: publicUrl });
                }
            } else {
                this.uploadError = "Échec de l'upload. Vérifiez votre connexion.";
            }

        } catch (err) {
            console.error('Upload failed', err);
            this.uploadError = "Erreur lors de l'upload.";
        } finally {
            this.isUploading = false;
        }
    }

    async saveSettings() {
        if (this.isUploading) return;

        this.isSaving = true;
        this.saveSuccess = false;
        this.uploadError = null;

        try {
            const success = await this.settingsService.updateSettings(this.settingsForm.value);
            if (success) {
                this.saveSuccess = true;
                setTimeout(() => this.saveSuccess = false, 3000);
            }
        } catch (error: any) {
            console.error('Error saving settings:', error);
            if (error.message && error.message.includes('row-level security')) {
                this.uploadError = "Erreur de permission : Vous n'êtes pas administrateur ou la connexion a expiré.";
            } else {
                this.uploadError = "Erreur lors de la sauvegarde : " + (error.message || 'Inconnue');
            }
        } finally {
            this.isSaving = false;
        }
    }
}
