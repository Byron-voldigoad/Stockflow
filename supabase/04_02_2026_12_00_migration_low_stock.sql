-- Function to get products where current_stock is less than or equal to min_stock_threshold
create or replace function public.get_low_stock_products()
returns setof public.products as $$
begin
  return query
  select *
  from public.products
  where current_stock <= min_stock_threshold
  order by current_stock asc;
end;
$$ language plpgsql security definer;
