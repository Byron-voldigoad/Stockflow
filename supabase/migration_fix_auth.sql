-- Fix for handle_new_user trigger function
-- This ensures that invalid roles don't crash the signup process
-- and sets the search_path for security/reliability.

CREATE OR REPLACE FUNCTION public.handle_new_user() 
RETURNS trigger AS $$
DECLARE
  extracted_role text;
  final_role public.user_role;
BEGIN
  -- Extract role from metadata, default to consultant if missing
  extracted_role := COALESCE(new.raw_user_meta_data->>'role', 'consultant');

  -- Validate role / Safe cast
  BEGIN
    final_role := extracted_role::public.user_role;
  EXCEPTION WHEN invalid_text_representation THEN
    final_role := 'consultant'::public.user_role;
  END;

  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    new.id, 
    new.email, 
    COALESCE(new.raw_user_meta_data->>'full_name', ''),
    final_role
  );
  
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Ensure necessary permissions
GRANT USAGE ON SCHEMA public TO postgres;
GRANT USAGE ON SCHEMA public TO anon;
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT USAGE ON SCHEMA public TO service_role;

GRANT ALL ON public.profiles TO postgres;
GRANT ALL ON public.profiles TO service_role;
-- Allow authenticated users to read profiles (needed for layout)
GRANT SELECT ON public.profiles TO authenticated;
-- Allow users to update their own profile
GRANT UPDATE ON public.profiles TO authenticated;

-- Explicitly allow insertion to profiles via the function (owned by postgres)
-- The function is security definer, so it uses owner permissions.
