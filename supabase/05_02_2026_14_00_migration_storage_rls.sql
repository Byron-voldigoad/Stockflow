-- 1. Fix RLS for app_settings
DROP POLICY IF EXISTS "Settings updatable by admins" ON public.app_settings;

-- Allow INSERT for admins (needed for first save or upsert)
CREATE POLICY "Settings insertable by admins" ON public.app_settings FOR INSERT WITH CHECK (
  exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);

-- Allow UPDATE for admins
CREATE POLICY "Settings updatable by admins" ON public.app_settings FOR UPDATE USING (
  exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);

-- 2. Configure Storage for 'app-assets'
-- Note: Bucket creation usually happens in dashboard or via API, but we can set policies if bucket exists
-- If using local Supabase or if extensions allow, we can try to create:
INSERT INTO storage.buckets (id, name, public) VALUES ('app-assets', 'app-assets', true)
ON CONFLICT (id) DO NOTHING;

-- Policy: Public Read
CREATE POLICY "Public Access" ON storage.objects FOR SELECT USING ( bucket_id = 'app-assets' );

-- Policy: Admin Upload/Update/Delete
CREATE POLICY "Admin Upload" ON storage.objects FOR INSERT WITH CHECK (
    bucket_id = 'app-assets' AND
    exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);

CREATE POLICY "Admin Update" ON storage.objects FOR UPDATE USING (
    bucket_id = 'app-assets' AND
    exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);

CREATE POLICY "Admin Delete" ON storage.objects FOR DELETE USING (
    bucket_id = 'app-assets' AND
    exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);
