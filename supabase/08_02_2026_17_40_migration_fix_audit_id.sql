-- Change entity_id to TEXT to support both UUIDs (Products, etc.) and Integers (Settings)
ALTER TABLE public.audit_logs ALTER COLUMN entity_id TYPE TEXT;

-- Update the RPC function signature to match
CREATE OR REPLACE FUNCTION public.log_audit_event(
    p_action TEXT,
    p_entity TEXT,
    p_entity_id TEXT DEFAULT NULL, -- Changed from UUID
    p_details JSONB DEFAULT NULL
)
RETURNS VOID AS $$
DECLARE
    v_user_id UUID;
BEGIN
    v_user_id := auth.uid();
    
    INSERT INTO public.audit_logs (user_id, action, entity, entity_id, details)
    VALUES (v_user_id, p_action, p_entity, p_entity_id, p_details);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
