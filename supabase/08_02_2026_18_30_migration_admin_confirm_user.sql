-- RPC to allow Admins to manually confirm a user's email
CREATE OR REPLACE FUNCTION public.admin_confirm_user_email(target_user_id UUID)
RETURNS VOID
SECURITY DEFINER
AS $$
BEGIN
  -- Check if executor is admin
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin') THEN
    RAISE EXCEPTION 'Access denied: Only admins can verify users.';
  END IF;

  -- Update auth.users
  UPDATE auth.users
  SET email_confirmed_at = now(),
      updated_at = now()
  WHERE id = target_user_id;
  
  -- Check if update happened (optional, but good for feedback)
  IF NOT FOUND THEN
    RAISE EXCEPTION 'User not found';
  END IF;
  
END;
$$ LANGUAGE plpgsql;
