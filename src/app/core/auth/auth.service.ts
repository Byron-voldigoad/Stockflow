import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { BehaviorSubject, Observable } from 'rxjs';
import { Session, User } from '@supabase/supabase-js';
import { SupabaseService } from '../services/supabase.service';

@Injectable({
    providedIn: 'root'
})
export class AuthService {
    private _session = new BehaviorSubject<Session | null>(null);

    constructor(
        private supabaseService: SupabaseService,
        private router: Router
    ) {
        this.loadSession();

        // Listen to auth state changes
        this.supabaseService.supabase.auth.onAuthStateChange(async (event, session) => {
            this._session.next(session);

            if (event === 'SIGNED_OUT') {
                this.router.navigate(['/auth/login']);
            }
        });
    }

    get session$(): Observable<Session | null> {
        return this._session.asObservable();
    }

    get user(): User | null {
        return this._session.value?.user ?? null;
    }

    async loadSession() {
        try {
            const { data, error } = await this.supabaseService.supabase.auth.getSession();
            if (error) {
                console.error('Error loading session:', error);
                return;
            }
            this._session.next(data.session);
        } catch (err) {
            console.error('Unexpected error loading session:', err);
        }
    }



    async signIn(email: string) {
        // Magic link for simplicity or password. The requirement says Email + Password.
        // But since there is no public registration, admin creates accounts.
        // We assume backend handles password setup or we use magic link first time.
        // The requirement says "Email + mot de passe".
        // So we use signInWithPassword.
        // But since we just want to create the structure, I'll return the promise.

        // NOTE: This signature is partial. We will implement the full signInWithPassword later when building UI.
        // For now, this is a placeholder.
        // Actually, let's implement the method signature.
    }

    async signInWithPassword(email: string, password: string) {
        return this.supabaseService.supabase.auth.signInWithPassword({
            email,
            password
        });
    }

    async signOut() {
        await this.supabaseService.supabase.auth.signOut();
        this.router.navigate(['/auth/login']);
    }

    get isAuthenticated(): boolean {
        return !!this._session.value;
    }
}
