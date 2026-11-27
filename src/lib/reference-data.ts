import type { createClient } from "@/lib/supabase/server";
import type { Brand, City, Province, Region } from "@/lib/types";

type Supabase = Awaited<ReturnType<typeof createClient>>;

const PAGE_SIZE = 1000;

/**
 * PostgREST caps responses (1000 rows by default). The Philippine city list is
 * larger than that, so page through a table with `.range()`. A unique
 * tiebreaker column keeps the pages stable.
 */
async function fetchAll<T>(
  supabase: Supabase,
  table: "brands" | "provinces" | "cities",
  orderBy: string,
  tiebreaker: string,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from(table)
      .select("*")
      .order(orderBy)
      .order(tiebreaker)
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    const page = (data ?? []) as unknown as T[];
    rows.push(...page);
    if (page.length < PAGE_SIZE) break;
  }
  return rows;
}

export type ListingFormReferenceData = {
  brands: Brand[];
  regions: Region[];
  provinces: Province[];
  cities: City[];
};

/** Brands + location tables needed by the listing form and directory. */
export async function loadListingFormReferenceData(
  supabase: Supabase,
): Promise<ListingFormReferenceData> {
  const [brands, regionsRes, provinces, cities] = await Promise.all([
    fetchAll<Brand>(supabase, "brands", "name", "id"),
    supabase.from("regions").select("*").order("sort_order"),
    fetchAll<Province>(supabase, "provinces", "name", "code"),
    fetchAll<City>(supabase, "cities", "name", "code"),
  ]);
  if (regionsRes.error) throw regionsRes.error;
  return {
    brands,
    regions: (regionsRes.data ?? []) as Region[],
    provinces,
    cities,
  };
}

/** Preset brands only, plus full location tables for browse filters. */
export async function loadDirectoryReferenceData(supabase: Supabase) {
  const data = await loadListingFormReferenceData(supabase);
  return {
    ...data,
    brands: data.brands.filter((brand) => brand.is_preset),
  };
}
