import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { SupabaseService } from '../../core/services/supabase.service';

interface UserProfile {
    id: string;
    email: string;
    full_name: string;
    role: 'admin' | 'manager' | 'consultant';
    created_at: string;
}

@Component({
    selector: 'app-users',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule],
    templateUrl: './users.component.html',
    styleUrl: './users.component.css'
})
export class UsersComponent implements OnInit {
    users: UserProfile[] = [];
    isLoading = true;
    showModal = false;

    userForm: FormGroup;

    constructor(
        private supabase: SupabaseService,
        private fb: FormBuilder
    ) {
        this.userForm = this.fb.group({
            email: ['', [Validators.required, Validators.email]],
            password: ['', [Validators.required, Validators.minLength(8)]],
            full_name: ['', Validators.required],
            role: ['consultant', Validators.required]
        });
    }

    async ngOnInit() {
        await this.loadUsers();
    }

    async loadUsers() {
        this.isLoading = true;
        try {
            const { data, error } = await this.supabase.supabase
                .from('profiles')
                .select('*')
                .order('created_at', { ascending: false });

            if (error) throw error;
            this.users = data || [];
        } catch (error) {
            console.error('Error loading users:', error);
        } finally {
            this.isLoading = false;
        }
    }

    openModal() {
        this.showModal = true;
        this.userForm.reset({ role: 'consultant' });
    }

    closeModal() {
        this.showModal = false;
    }

    async createUser() {
        if (this.userForm.invalid) return;

        const { email, password, full_name, role } = this.userForm.value;

        try {
            // Create user via Supabase Auth Admin API (requires service_role key on backend)
            // For frontend, we use signUp with metadata - the trigger will create the profile
            const { error } = await this.supabase.supabase.auth.signUp({
                email,
                password,
                options: {
                    data: { full_name, role }
                }
            });

            if (error) throw error;

            alert('Utilisateur créé. Un email de confirmation a été envoyé.');
            this.closeModal();
            await this.loadUsers();
        } catch (error: any) {
            console.error('Error creating user:', error);
            alert('Erreur: ' + error.message);
        }
    }

    async updateRole(userId: string, newRole: string) {
        try {
            await this.supabase.supabase
                .from('profiles')
                .update({ role: newRole })
                .eq('id', userId);
            await this.loadUsers();
        } catch (error) {
            console.error('Error updating role:', error);
        }
    }

    getRoleBadgeClass(role: string): string {
        switch (role) {
            case 'admin': return 'bg-primary-100 text-primary-700';
            case 'manager': return 'bg-success/10 text-success';
            default: return 'bg-dark-100 text-dark-600';
        }
    }
}
