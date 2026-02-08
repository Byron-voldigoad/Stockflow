import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { SupabaseService } from '../../core/services/supabase.service';
import { AuthService } from '../../core/auth/auth.service';

interface UserProfile {
    id: string;
    email: string;
    full_name: string;
    role: 'admin' | 'manager' | 'consultant';
    avatar_url?: string;
    created_at: string;
    last_sign_in_at?: string;
    is_active?: boolean;
    email_confirmed_at?: string;
}

@Component({
    selector: 'app-users',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, FormsModule],
    templateUrl: './users.component.html',
    styleUrl: './users.component.css'
})
export class UsersComponent implements OnInit {
    users: UserProfile[] = [];
    isLoading = true;
    showModal = false;
    currentUserRole: string | null = null;

    // Filters
    searchQuery = '';
    selectedRole = '';

    get filteredUsers() {
        return this.users.filter(u => {
            const matchesSearch = (u.full_name || '').toLowerCase().includes(this.searchQuery.toLowerCase()) ||
                u.email.toLowerCase().includes(this.searchQuery.toLowerCase());
            const matchesRole = this.selectedRole ? u.role === this.selectedRole : true;
            return matchesSearch && matchesRole;
        });
    }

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
        // Load role first to decide which query to run
        await this.loadCurrentUserRole();
        await this.loadUsers();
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
            let data: UserProfile[] = [];
            let error;

            // Always fetch full list via RPC to get auth details (last_sign_in, etc.)
            // The RPC is now accessible to all roles (admin, manager, consultant)
            const response = await this.supabase.supabase
                .rpc('get_admin_users_list');
            data = response.data || [];
            error = response.error;

            if (error) throw error;
            this.users = data;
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

    async verifyUser(userId: string) {
        if (this.currentUserRole !== 'admin') return;

        if (!confirm("Voulez-vous valider manuellement cet utilisateur ?")) return;

        try {
            const { error } = await this.supabase.supabase.rpc('admin_confirm_user_email', {
                target_user_id: userId
            });

            if (error) throw error;

            alert("Utilisateur validé avec succès !");
            await this.loadUsers();
        } catch (error: any) {
            console.error('Error verifying user:', error);
            alert("Erreur lors de la validation : " + error.message);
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
