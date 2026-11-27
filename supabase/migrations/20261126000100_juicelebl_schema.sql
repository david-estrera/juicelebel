-- JuiceLebl core schema: profiles, brands, locations, listings, photos, favorites

create extension if not exists "pgcrypto";

create type public.brand_category as enum (
  'designer_niche',
  'middle_eastern',
  'indonesian',
  'pinoy'
);

create type public.listing_type as enum ('p1', 'p2');

create type public.listing_status as enum ('available', 'reserved', 'sold');

create type public.presentation_status as enum (
  'full_presentation',
  'no_box_cap_included',
  'no_cap',
  'tester_unboxed',
  'other'
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  avatar_url text,
  messenger_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.brands (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  category public.brand_category not null,
  is_preset boolean not null default false,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create index brands_category_idx on public.brands (category);
create index brands_name_idx on public.brands (name);

create table public.regions (
  code text primary key,
  name text not null,
  display_name text not null,
  is_ncr boolean not null default false,
  sort_order integer not null default 0
);

create table public.provinces (
  code text primary key,
  region_code text not null references public.regions (code) on delete cascade,
  name text not null
);

create index provinces_region_idx on public.provinces (region_code);

create table public.cities (
  code text primary key,
  region_code text not null references public.regions (code) on delete cascade,
  province_code text references public.provinces (code) on delete cascade,
  name text not null,
  is_city boolean not null default true,
  is_municipality boolean not null default false
);

create index cities_region_idx on public.cities (region_code);
create index cities_province_idx on public.cities (province_code);

create table public.listings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles (id) on delete cascade,
  listing_type public.listing_type not null,
  price_php integer,
  trade_preferences text,
  trade_value_notes text,
  brand_id uuid not null references public.brands (id),
  fragrance_name text not null,
  concentration text not null,
  volume_ml numeric(8, 2) not null check (volume_ml > 0),
  presentation public.presentation_status not null default 'full_presentation',
  batch_code text,
  condition_notes text,
  status public.listing_status not null default 'available',
  region_code text not null references public.regions (code),
  province_code text references public.provinces (code),
  city_code text not null references public.cities (code),
  meetup_area text,
  messenger_url text,
  juice_percentage numeric(5, 2),
  is_deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint listings_p1_price check (
    (listing_type = 'p1' and price_php is not null and price_php >= 0 and trade_preferences is null)
    or (listing_type = 'p2' and price_php is null and trade_preferences is not null and length(trim(trade_preferences)) > 0)
  ),
  constraint listings_meetup_len check (meetup_area is null or char_length(meetup_area) <= 120)
);

create index listings_browse_idx on public.listings (is_deleted, status, created_at desc);
create index listings_seller_idx on public.listings (seller_id);
create index listings_brand_idx on public.listings (brand_id);
create index listings_location_idx on public.listings (region_code, province_code, city_code);
create index listings_type_idx on public.listings (listing_type);
create index listings_juice_idx on public.listings (juice_percentage desc nulls last);

create table public.listing_photos (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  storage_path text not null,
  sort_order integer not null default 0,
  is_primary boolean not null default false,
  full_y numeric(6, 5) not null default 0.15 check (full_y >= 0 and full_y <= 1),
  bottom_y numeric(6, 5) not null default 0.85 check (bottom_y >= 0 and bottom_y <= 1),
  current_y numeric(6, 5) not null default 0.45 check (current_y >= 0 and current_y <= 1),
  juice_percentage numeric(5, 2) not null default 50 check (juice_percentage >= 0 and juice_percentage <= 100),
  juice_manually_tuned boolean not null default false,
  created_at timestamptz not null default now()
);

create index listing_photos_listing_idx on public.listing_photos (listing_id, sort_order);

create table public.favorites (
  user_id uuid not null references public.profiles (id) on delete cascade,
  listing_id uuid not null references public.listings (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger listings_set_updated_at
before update on public.listings
for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.validate_listing_location()
returns trigger
language plpgsql
as $$
declare
  city_row public.cities%rowtype;
begin
  select * into city_row from public.cities where code = new.city_code;
  if not found then
    raise exception 'Invalid city_code';
  end if;
  if city_row.region_code <> new.region_code then
    raise exception 'city_code does not belong to region_code';
  end if;
  if city_row.province_code is null then
    if new.province_code is not null then
      raise exception 'province_code must be null for this city';
    end if;
  else
    if new.province_code is null or new.province_code <> city_row.province_code then
      raise exception 'province_code must match the city province';
    end if;
  end if;
  return new;
end;
$$;

create trigger listings_validate_location
before insert or update on public.listings
for each row execute function public.validate_listing_location();

create or replace function public.sync_listing_juice_from_primary()
returns trigger
language plpgsql
as $$
begin
  if new.is_primary then
    update public.listing_photos
    set is_primary = false
    where listing_id = new.listing_id and id <> new.id and is_primary = true;

    update public.listings
    set juice_percentage = new.juice_percentage
    where id = new.listing_id;
  end if;
  return new;
end;
$$;

create trigger listing_photos_sync_juice
after insert or update on public.listing_photos
for each row execute function public.sync_listing_juice_from_primary();

-- Row Level Security
alter table public.profiles enable row level security;
alter table public.brands enable row level security;
alter table public.regions enable row level security;
alter table public.provinces enable row level security;
alter table public.cities enable row level security;
alter table public.listings enable row level security;
alter table public.listing_photos enable row level security;
alter table public.favorites enable row level security;

create policy "Public can read profiles"
  on public.profiles for select
  using (true);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Public can read brands"
  on public.brands for select
  using (true);

create policy "Authenticated can insert custom brands"
  on public.brands for insert
  to authenticated
  with check (is_preset = false and created_by = auth.uid());

create policy "Public can read regions"
  on public.regions for select
  using (true);

create policy "Public can read provinces"
  on public.provinces for select
  using (true);

create policy "Public can read cities"
  on public.cities for select
  using (true);

create policy "Public can read listings"
  on public.listings for select
  using (is_deleted = false);

create policy "Owners can insert listings"
  on public.listings for insert
  to authenticated
  with check (seller_id = auth.uid());

create policy "Owners can update listings"
  on public.listings for update
  to authenticated
  using (seller_id = auth.uid())
  with check (seller_id = auth.uid());

create policy "Owners can delete listings"
  on public.listings for delete
  to authenticated
  using (seller_id = auth.uid());

create policy "Public can read listing photos"
  on public.listing_photos for select
  using (
    exists (
      select 1 from public.listings l
      where l.id = listing_id and l.is_deleted = false
    )
  );

create policy "Owners can insert listing photos"
  on public.listing_photos for insert
  to authenticated
  with check (
    exists (
      select 1 from public.listings l
      where l.id = listing_id and l.seller_id = auth.uid()
    )
  );

create policy "Owners can update listing photos"
  on public.listing_photos for update
  to authenticated
  using (
    exists (
      select 1 from public.listings l
      where l.id = listing_id and l.seller_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.listings l
      where l.id = listing_id and l.seller_id = auth.uid()
    )
  );

create policy "Owners can delete listing photos"
  on public.listing_photos for delete
  to authenticated
  using (
    exists (
      select 1 from public.listings l
      where l.id = listing_id and l.seller_id = auth.uid()
    )
  );

create policy "Users can read own favorites"
  on public.favorites for select
  to authenticated
  using (user_id = auth.uid());

create policy "Users can insert own favorites"
  on public.favorites for insert
  to authenticated
  with check (user_id = auth.uid());

create policy "Users can delete own favorites"
  on public.favorites for delete
  to authenticated
  using (user_id = auth.uid());

-- Storage bucket for listing photos
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'listing-photos',
  'listing-photos',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "Public can read listing photos bucket"
  on storage.objects for select
  using (bucket_id = 'listing-photos');

create policy "Owners can upload listing photos"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'listing-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Owners can update listing photos objects"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'listing-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'listing-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Owners can delete listing photos objects"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'listing-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
