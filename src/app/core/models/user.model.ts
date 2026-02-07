export type UserRole = 'admin' | 'manager' | 'consultant';

export interface User {
    id: string;
    email: string;
    role: UserRole;
    created_at: string;
    last_sign_in_at?: string;
    user_metadata?: {
        full_name?: string;
        avatar_url?: string;
        [key: string]: any;
    };
}
