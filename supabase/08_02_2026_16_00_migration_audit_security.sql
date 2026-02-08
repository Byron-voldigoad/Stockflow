-- 1. ADD SOFT DELETE COLUMNS
-- Products
DO $$ BEGIN
    ALTER TABLE public.products ADD COLUMN deleted_at TIMESTAMP WITH TIME ZONE DEFAULT NULL;
EXCEPTION
    WHEN duplicate_column THEN null;
END $$;

-- Categories
DO $$ BEGIN
    ALTER TABLE public.categories ADD COLUMN deleted_at TIMESTAMP WITH TIME ZONE DEFAULT NULL;
EXCEPTION
    WHEN duplicate_column THEN null;
END $$;

-- 2. ADD SECURITY FLAGS
-- Profiles (User Status)
DO $$ BEGIN
    ALTER TABLE public.profiles ADD COLUMN is_active BOOLEAN DEFAULT TRUE;
EXCEPTION
    WHEN duplicate_column THEN null;
END $$;

-- 3. CREATE AUDIT LOGS TABLE
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    user_id UUID REFERENCES public.profiles(id),
    action TEXT NOT NULL, -- 'CREATE', 'UPDATE', 'SOFT_DELETE', 'RESTORE', 'DELETE'
    entity TEXT NOT NULL, -- 'products', 'categories', 'profiles'
    entity_id TEXT,
    details JSONB
);

-- 4. RLS FOR AUDIT LOGS
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Only Admins can view audit logs
DROP POLICY IF EXISTS "Admins can view audit logs" ON public.audit_logs;
CREATE POLICY "Admins can view audit logs" ON public.audit_logs
    FOR SELECT USING (
        exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
    );

-- System/Triggers can insert (bypass RLS for triggers usually, or standard insert policy)
-- Since triggers run with SECURITY DEFINER or as the user, we might need an insert policy if not using security definer function.
-- But the function below is SECURITY DEFINER.

-- 5. AUDIT TRIGGER FUNCTION
CREATE OR REPLACE FUNCTION public.handle_audit_log()
RETURNS TRIGGER AS $$
DECLARE
    current_user_id UUID;
    audit_action TEXT;
    entity_name TEXT;
    payload JSONB;
    target_id TEXT;
BEGIN
    current_user_id := auth.uid();
    entity_name := TG_TABLE_NAME;
    
    -- If no user (system action), we might still want to log, or skip. 
    -- Let's log with null user_id if system.
    
    IF (TG_OP = 'INSERT') THEN
        audit_action := 'CREATE';
        payload := row_to_json(NEW);
        target_id := NEW.id::TEXT;
        
    ELSIF (TG_OP = 'UPDATE') THEN
        audit_action := 'UPDATE';
        target_id := NEW.id::TEXT;
        
        -- Detect Soft Delete / Restore for supported tables
        IF (TG_TABLE_NAME IN ('products', 'categories')) THEN
             IF (NEW.deleted_at IS NOT NULL AND OLD.deleted_at IS NULL) THEN
                audit_action := 'SOFT_DELETE';
             ELSIF (NEW.deleted_at IS NULL AND OLD.deleted_at IS NOT NULL) THEN
                audit_action := 'RESTORE';
             END IF;
        END IF;

        -- Detect Role/Status Change for profiles
        IF (TG_TABLE_NAME = 'profiles') THEN
             IF (NEW.role IS DISTINCT FROM OLD.role) THEN
                audit_action := 'ROLE_CHANGE';
             END IF;
             IF (NEW.is_active IS DISTINCT FROM OLD.is_active) THEN
                 IF (NEW.is_active = FALSE) THEN
                    audit_action := 'USER_DEACTIVATED';
                 ELSE
                    audit_action := 'USER_ACTIVATED';
                 END IF;
             END IF;
        END IF;

        payload := jsonb_build_object('old', row_to_json(OLD), 'new', row_to_json(NEW));
        
    ELSIF (TG_OP = 'DELETE') THEN
        audit_action := 'DELETE';
        payload := row_to_json(OLD);
        target_id := OLD.id::TEXT;
    END IF;

    -- Insert Log
    INSERT INTO public.audit_logs (user_id, action, entity, entity_id, details)
    VALUES (current_user_id, audit_action, entity_name, target_id, payload);

    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 6. ATTACH TRIGGERS
-- Products
DROP TRIGGER IF EXISTS audit_products ON public.products;
CREATE TRIGGER audit_products
AFTER INSERT OR UPDATE OR DELETE ON public.products
FOR EACH ROW EXECUTE FUNCTION public.handle_audit_log();

-- Categories
DROP TRIGGER IF EXISTS audit_categories ON public.categories;
CREATE TRIGGER audit_categories
AFTER INSERT OR UPDATE OR DELETE ON public.categories
FOR EACH ROW EXECUTE FUNCTION public.handle_audit_log();

-- Profiles (Only track critical updates)
DROP TRIGGER IF EXISTS audit_profiles ON public.profiles;
CREATE TRIGGER audit_profiles
AFTER UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.handle_audit_log();

-- App Settings
DROP TRIGGER IF EXISTS audit_settings ON public.app_settings;
CREATE TRIGGER audit_settings
AFTER UPDATE ON public.app_settings
FOR EACH ROW EXECUTE FUNCTION public.handle_audit_log();
