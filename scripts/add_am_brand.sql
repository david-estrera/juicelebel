insert into public.brands (name, slug, category, is_preset)
values ('A&M', 'a-and-m', 'pinoy'::public.brand_category, true)
on conflict (slug) do update set
  name = excluded.name,
  category = excluded.category,
  is_preset = true;
