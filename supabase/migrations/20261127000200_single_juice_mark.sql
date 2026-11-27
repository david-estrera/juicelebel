-- At most one juice-marked photo per listing; mark may be on any photo (not only primary).

-- Keep a single mark on listings that already have several.
with ranked as (
  select
    id,
    row_number() over (
      partition by listing_id
      order by is_primary desc, sort_order asc, created_at asc
    ) as rn
  from public.listing_photos
  where has_juice_mark = true
)
update public.listing_photos p
set has_juice_mark = false
from ranked r
where p.id = r.id and r.rn > 1;

create unique index if not exists listing_photos_one_juice_mark_idx
  on public.listing_photos (listing_id)
  where has_juice_mark = true;

create or replace function public.sync_listing_juice_from_primary()
returns trigger
language plpgsql
as $$
declare
  marked_juice numeric(5, 2);
begin
  -- Keep a single primary photo.
  if new.is_primary then
    update public.listing_photos
    set is_primary = false
    where listing_id = new.listing_id
      and id <> new.id
      and is_primary = true;
  end if;

  -- Keep a single juice mark; listing juice follows that photo (any photo).
  if new.has_juice_mark then
    update public.listing_photos
    set has_juice_mark = false
    where listing_id = new.listing_id
      and id <> new.id
      and has_juice_mark = true;

    update public.listings
    set juice_percentage = new.juice_percentage
    where id = new.listing_id;
  else
    select juice_percentage
      into marked_juice
    from public.listing_photos
    where listing_id = new.listing_id
      and has_juice_mark = true
    order by sort_order asc
    limit 1;

    update public.listings
    set juice_percentage = marked_juice
    where id = new.listing_id;
  end if;

  return new;
end;
$$;

create or replace function public.sync_listing_juice_after_photo_delete()
returns trigger
language plpgsql
as $$
declare
  marked_juice numeric(5, 2);
begin
  select juice_percentage
    into marked_juice
  from public.listing_photos
  where listing_id = old.listing_id
    and has_juice_mark = true
  order by sort_order asc
  limit 1;

  update public.listings
  set juice_percentage = marked_juice
  where id = old.listing_id;

  return old;
end;
$$;

drop trigger if exists listing_photos_sync_juice_delete on public.listing_photos;
create trigger listing_photos_sync_juice_delete
after delete on public.listing_photos
for each row execute function public.sync_listing_juice_after_photo_delete();

-- Refresh listing juice from current marks.
update public.listings l
set juice_percentage = src.juice_percentage
from (
  select listing_id, juice_percentage
  from public.listing_photos
  where has_juice_mark = true
) src
where l.id = src.listing_id;

update public.listings l
set juice_percentage = null
where not exists (
  select 1
  from public.listing_photos p
  where p.listing_id = l.id and p.has_juice_mark = true
);
