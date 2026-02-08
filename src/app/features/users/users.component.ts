import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { SupabaseService } from '../../core/services/supabase.service';
import { AuthService } from '../../core/auth/auth.service';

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
    currentUserRole: string | null = null;

    userForm: FormGroup;

    constructor(
        private supabase: SupabaseService,
        private authService: AuthService,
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
        await Promise.all([
            this.loadUsers(),
            this.loadCurrentUserRole()
        ]);
    }

    async loadCurrentUserRole() {
        const userId = this.authService.user?.id;
        if (!userId) return;

        const { data } = await this.supabase.supabase
            .from('profiles')
            .select('role')
            .eq('id', userId)
            .single();

        this.currentUserRole = data?.role;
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
        if (this.currentUserRole !== 'admin') {
            alert("Seul un administrateur peut créer des utilisateurs.");
            return;
        }

        if (this.userForm.invalid) return;

        const full_name = this.userForm.value.full_name?.trim();
        const email = this.userForm.value.email?.trim();
        const password = this.userForm.value.password;
        const role = this.userForm.value.role;

        try {
            const { error, data } = await this.supabase.supabase.auth.signUp({
                email,
                password,
                options: {
                    data: { full_name, role }
                }
            });

            if (error) throw error;

            alert('Utilisateur créé avec succès !');
            this.closeModal();
            await this.loadUsers();

        } catch (error: any) {
            console.error('Error creating user:', error);
            alert('Erreur: ' + (error.message || error.error_description || error));
        }
    }

    async updateRole(userId: string, newRole: string) {
        if (this.currentUserRole !== 'admin') {
            alert("Action non autorisée.");
            return;
        }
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
