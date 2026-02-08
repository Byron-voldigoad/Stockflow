import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { SettingsService, AppSettings } from '../../core/services/settings.service';

@Component({
    selector: 'app-login',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule],
    templateUrl: './login.component.html',
    styleUrl: './login.component.css'
})
export class LoginComponent implements OnInit {
    loginForm: FormGroup;
    isLoading = false;
    errorMessage = '';
    settings: AppSettings | null = null;

    // Fallback images
    defaultHero = 'https://images.unsplash.com/photo-1553413077-190dd305871c?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80';

    constructor(
        private fb: FormBuilder,
        private authService: AuthService,
        private router: Router,
        private settingsService: SettingsService
    ) {
        this.loginForm = this.fb.group({
            email: ['', [Validators.required, Validators.email]],
            password: ['', [Validators.required, Validators.minLength(6)]]
        });
    }

    ngOnInit() {
        this.settingsService.settings$.subscribe(settings => {
            console.log('Login settings received:', settings);
            this.settings = settings;

            // Force strict check for empty string
            if (!this.settings.hero_image_url || this.settings.hero_image_url.trim() === '') {
                this.settings.hero_image_url = this.defaultHero;
            }
        });
    }

    async onSubmit() {
        if (this.loginForm.invalid) return;

        this.isLoading = true;
        this.errorMessage = '';

        const { email, password } = this.loginForm.value;

        try {
            const { error } = await this.authService.signInWithPassword(email, password);

            if (error) {
                this.errorMessage = 'Identifiants incorrects';
            } else {
                this.router.navigate(['/dashboard']);
            }
        } catch (err) {
            this.errorMessage = 'Une erreur est survenue. Veuillez réessayer.';
        } finally {
            this.isLoading = false;
        }
    }
}
