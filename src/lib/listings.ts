import type { createClient } from "@/lib/supabase/server";
import type { BrandCategory, ListingStatus, ListingType } from "@/lib/types";

export type BrowseFilters = {
  region?: string;
  province?: string;
  city?: string;
  type?: ListingType | "all";
  brand?: string;
  /** One or more brand categories; empty/undefined means all. */
  categories?: BrandCategory[];
  status?: ListingStatus | "all";
  sort?: "newest" | "price_asc" | "price_desc" | "juice_desc";
  q?: string;
};

type Supabase = Awaited<ReturnType<typeof createClient>>;

const LISTING_SELECT = `
  *,
  brands (id, name, slug, category, is_preset),
  regions (code, name, display_name, is_ncr),
  provinces (code, name),
  cities (code, name),
  profiles!listings_seller_id_fkey (id, display_name, avatar_url, messenger_url),
  listing_photos (*)
`;

export async function fetchListings(supabase: Supabase, filters: BrowseFilters) {
  let query = supabase
    .from("listings")
    .select(LISTING_SELECT, { count: "exact" })
    .eq("is_deleted", false);

  const status = filters.status ?? "all";
  if (status === "all") {
    query = query.in("status", ["available", "reserved"]);
  } else {
    query = query.eq("status", status);
  }

  if (filters.region) query = query.eq("region_code", filters.region);
  if (filters.province) query = query.eq("province_code", filters.province);
  if (filters.city) query = query.eq("city_code", filters.city);
  if (filters.type && filters.type !== "all") {
    query = query.eq("listing_type", filters.type);
  }
  if (filters.brand) query = query.eq("brand_id", filters.brand);
  if (filters.q) {
    query = query.ilike("fragrance_name", `%${filters.q}%`);
  }

  if (filters.categories && filters.categories.length > 0) {
    const { data: brands } = await supabase
      .from("brands")
      .select("id")
      .in("category", filters.categories);
    const ids = (brands ?? []).map((b) => b.id);
    if (ids.length === 0) {
      return { listings: [], count: 0 };
    }
    query = query.in("brand_id", ids);
  }

  const sort = filters.sort ?? "newest";
  switch (sort) {
    case "price_asc":
      query = query
        .order("listing_type", { ascending: true })
        .order("price_php", { ascending: true, nullsFirst: false });
      break;
    case "price_desc":
      query = query
        .order("listing_type", { ascending: true })
        .order("price_php", { ascending: false, nullsFirst: false });
      break;
    case "juice_desc":
      query = query.order("juice_percentage", {
        ascending: false,
        nullsFirst: false,
      });
      break;
    default:
      query = query.order("created_at", { ascending: false });
  }

  const { data, error, count } = await query.limit(60);
  if (error) throw error;
  return { listings: data ?? [], count: count ?? 0 };
}

export async function fetchListingById(supabase: Supabase, id: string) {
  const { data, error } = await supabase
    .from("listings")
    .select(LISTING_SELECT)
    .eq("id", id)
    .eq("is_deleted", false)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export function photoPublicUrl(storagePath: string) {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return `${base}/storage/v1/object/public/listing-photos/${storagePath}`;
}
