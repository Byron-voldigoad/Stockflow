-- -----------------------------------------------------------------------------
-- MIGRATION: ADD CATEGORIES TABLE & UPDATE PRODUCTS
-- -----------------------------------------------------------------------------

BEGIN;

-- 1. Create Categories Table
CREATE TABLE public.categories (
  id uuid DEFAULT uuid_generate_v4() PRIMARY KEY,
  name text UNIQUE NOT NULL,
  description text,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

-- Policies for Categories
CREATE POLICY "View categories" ON public.categories FOR SELECT USING (true);
CREATE POLICY "Manage categories" ON public.categories FOR ALL USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'manager'))
);

-- 2. Update Products Table
-- Add category_id column
ALTER TABLE public.products ADD COLUMN category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL;

-- (Optional) If you want to keep data, you would migrate 'category' text to 'categories' table here.
-- For now, we assume we can drop the old column or keep it for reference until data is cleaned.
-- Let's migrate existing distinct text categories to the new table
INSERT INTO public.categories (name)
SELECT DISTINCT category FROM public.products WHERE category IS NOT NULL
ON CONFLICT (name) DO NOTHING;

-- Update products to point to the new category_ids
UPDATE public.products p
SET category_id = c.id
FROM public.categories c
WHERE p.category = c.name;

-- Now drop the old text column
ALTER TABLE public.products DROP COLUMN category;

COMMIT;
