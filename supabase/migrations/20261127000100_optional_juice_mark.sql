-- Juice level is optional per photo. Only marked photos sync to the listing.

alter table public.listing_photos
  add column if not exists has_juice_mark boolean not null default false;

-- Preserve juice on photos that were already published before this change.
update public.listing_photos
set has_juice_mark = true;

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
    set juice_percentage = case
      when new.has_juice_mark then new.juice_percentage
      else null
    end
    where id = new.listing_id;
  end if;
  return new;
end;
$$;
