-- -----------------------------------------------------------------------------
-- 1. SETUP & UTILS
-- -----------------------------------------------------------------------------

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- Define Enum for Role (Admin, Manager, Consultant)
DO $$ BEGIN
    CREATE TYPE public.user_role AS ENUM ('admin', 'manager', 'consultant');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- -----------------------------------------------------------------------------
-- 2. PUBLIC PROFILES
-- -----------------------------------------------------------------------------
create table public.profiles (
  id uuid references auth.users not null primary key,
  email text,
  role public.user_role default 'consultant'::public.user_role not null,
  full_name text,
  avatar_url text,
  updated_at timestamp with time zone,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.profiles enable row level security;

create policy "Public profiles are viewable by everyone." on public.profiles for select using (true);
create policy "Users can update own profile." on public.profiles for update using (auth.uid() = id);

-- Trigger to create profile
create or replace function public.handle_new_user() 
returns trigger as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id, 
    new.email, 
    new.raw_user_meta_data->>'full_name', 
    coalesce((new.raw_user_meta_data->>'role')::public.user_role, 'consultant'::public.user_role)
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 2.5 CATEGORIES
-- -----------------------------------------------------------------------------
create table public.categories (
  id uuid default uuid_generate_v4() primary key,
  name text unique not null,
  description text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.categories enable row level security;

create policy "View categories" on public.categories for select using (true);
create policy "Manage categories" on public.categories for all using (
  exists (select 1 from public.profiles where id = auth.uid() and role in ('admin', 'manager'))
);

-- -----------------------------------------------------------------------------
-- 3. PRODUCTS
-- -----------------------------------------------------------------------------
create table public.products (
  id uuid default uuid_generate_v4() primary key,
  sku text unique not null,
  name text not null,
  description text,
  category_id uuid references public.categories(id) on delete set null,
  image_url text,
  current_stock int default 0 not null check (current_stock >= 0),
  min_stock_threshold int default 5 not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.products enable row level security;

create policy "Products viewable by everyone" on public.products for select using (true);
create policy "Insert products" on public.products for insert with check (
  exists (select 1 from public.profiles where id = auth.uid() and role in ('admin', 'manager'))
);
create policy "Update products" on public.products for update using (
  exists (select 1 from public.profiles where id = auth.uid() and role in ('admin', 'manager'))
);
create policy "Delete products" on public.products for delete using (
  exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);

-- -----------------------------------------------------------------------------
-- 4. STOCK MOVEMENTS
-- -----------------------------------------------------------------------------
create table public.stock_movements (
  id uuid default uuid_generate_v4() primary key,
  product_id uuid references public.products(id) on delete cascade not null,
  user_id uuid references public.profiles(id) not null, -- Who performed the action
  type text not null check (type in ('IN', 'OUT')),
  quantity int not null check (quantity > 0),
  description text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.stock_movements enable row level security;

create policy "View movements" on public.stock_movements for select using (true);
create policy "Insert movements" on public.stock_movements for insert with check (
  exists (select 1 from public.profiles where id = auth.uid() and role in ('admin', 'manager'))
);

-- -----------------------------------------------------------------------------
-- 5. STOCK CALCULATION TRIGGER
-- -----------------------------------------------------------------------------
create or replace function public.update_stock_count()
returns trigger as $$
begin
  if (NEW.type = 'IN') then
    update public.products
    set current_stock = current_stock + NEW.quantity,
        updated_at = now()
    where id = NEW.product_id;
  elsif (NEW.type = 'OUT') then
    -- Check if stock is sufficient
    -- Since we have a constraint on products (current_stock >= 0),
    -- if this update fails, the transaction rolls back.
    update public.products
    set current_stock = current_stock - NEW.quantity,
        updated_at = now()
    where id = NEW.product_id;
  end if;
  return NEW;
end;
$$ language plpgsql security definer;

create trigger on_stock_movement_created
  after insert on public.stock_movements
  for each row execute procedure public.update_stock_count();

-- -----------------------------------------------------------------------------
-- 6. APP SETTINGS
-- -----------------------------------------------------------------------------
create table public.app_settings (
  id int primary key default 1 check (id = 1),
  app_name text default 'StockFlow',
  logo_url text,
  footer_text text
);

alter table public.app_settings enable row level security;
create policy "Read settings" on public.app_settings for select using (true);
create policy "Update settings" on public.app_settings for update using (
  exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);

insert into public.app_settings (id, app_name) values (1, 'StockFlow') on conflict do nothing;
