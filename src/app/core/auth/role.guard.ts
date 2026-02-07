import { inject } from '@angular/core';
import { Router, CanActivateFn } from '@angular/router';
import { AuthService } from './auth.service';
import { map, take } from 'rxjs/operators';
import { UserRole } from '../models/user.model';

export const roleGuard = (allowedRoles: UserRole[]): CanActivateFn => {
    return (route, state) => {
        const authService = inject(AuthService);
        const router = inject(Router);

        return authService.session$.pipe(
            take(1),
            map(session => {
                if (!session) {
                    return router.createUrlTree(['/auth/login']);
                }

                // In a real app, role is stored in user_metadata or a separate 'profiles' table.
                // For StockFlow, we will store it in user_metadata for simplicity as per requirements (Supabase Roles)
                // Or we fetch it from a table.
                // For now, let's assume it's in user_metadata.role
                const role = session.user.user_metadata['role'] as UserRole;

                if (allowedRoles.includes(role)) {
                    return true;
                }

                // Redirect to dashboard or forbidden page if role not allowed
                return router.createUrlTree(['/']);
            })
        );
    };
};
