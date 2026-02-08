-- -----------------------------------------------------------------------------
-- MIGRATION: AUTO-GENERATE SKU
-- -----------------------------------------------------------------------------

BEGIN;

-- 1. Create Function to Generate SKU
CREATE OR REPLACE FUNCTION public.generate_sku()
RETURNS TRIGGER AS $$
DECLARE
    prefix text;
    next_seq int;
    category_name text;
BEGIN
    -- Get the category name
    SELECT name INTO category_name FROM public.categories WHERE id = NEW.category_id;
    
    -- If no category (shouldn't happen with constraints, but safety first), use 'GEN'
    IF category_name IS NULL THEN
        prefix := 'GEN';
    ELSE
        -- Take first 3 letters, uppercase, remove spaces/special chars if needed
        prefix := UPPER(SUBSTRING(REGEXP_REPLACE(category_name, '[^a-zA-Z]', '', 'g') FROM 1 FOR 3));
        -- Ensure prefix is at least 3 chars (pad with X if needed)
        IF LENGTH(prefix) < 3 THEN
           prefix := RPAD(prefix, 3, 'X');
        END IF;
    END IF;

    -- Find the next sequence number for this prefix
    -- We look for SKUs starting with this prefix and extract the number
    -- Format assumed: PRE-0001
    SELECT COALESCE(MAX(SUBSTRING(sku FROM 5)::int), 0) + 1
    INTO next_seq
    FROM public.products
    WHERE sku LIKE prefix || '-%';

    -- Set the new SKU
    NEW.sku := prefix || '-' || LPAD(next_seq::text, 4, '0');

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 2. Create Trigger
DROP TRIGGER IF EXISTS set_sku_on_insert ON public.products;

CREATE TRIGGER set_sku_on_insert
    BEFORE INSERT ON public.products
    FOR EACH ROW
    EXECUTE FUNCTION public.generate_sku();

COMMIT;
