-- Add new columns to app_settings table for dynamic configuration
ALTER TABLE public.app_settings 
ADD COLUMN IF NOT EXISTS login_title text DEFAULT 'Bienvenue sur StockFlow',
ADD COLUMN IF NOT EXISTS login_subtitle text DEFAULT 'Gérez votre stock avec élégance et performance.',
ADD COLUMN IF NOT EXISTS hero_image_url text DEFAULT 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=2564&auto=format&fit=crop';

-- Ensure RLS allows reads by everyone (for login page)
DROP POLICY IF EXISTS "Settings viewable by everyone" ON public.app_settings;
CREATE POLICY "Settings viewable by everyone" ON public.app_settings FOR SELECT USING (true);

-- Ensure only admins can update
DROP POLICY IF EXISTS "Settings updatable by admins" ON public.app_settings;
CREATE POLICY "Settings updatable by admins" ON public.app_settings FOR UPDATE USING (
  exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);
