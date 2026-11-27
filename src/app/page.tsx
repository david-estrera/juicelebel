import { Suspense } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { fetchListings, type BrowseFilters } from "@/lib/listings";
import { loadDirectoryReferenceData } from "@/lib/reference-data";
import { DirectoryFilters } from "@/components/directory-filters";
import { ListingCard } from "@/components/listing-card";
import {
  BRAND_CATEGORY_LABELS,
  type BrandCategory,
  type ListingStatus,
  type ListingType,
} from "@/lib/types";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const VALID_CATEGORIES = new Set(
  Object.keys(BRAND_CATEGORY_LABELS) as BrandCategory[],
);

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function parseCategories(
  value: string | string[] | undefined,
): BrandCategory[] {
  const raw = Array.isArray(value) ? value.join(",") : (value ?? "");
  return raw
    .split(",")
    .map((part) => part.trim())
    .filter((part): part is BrandCategory =>
      VALID_CATEGORIES.has(part as BrandCategory),
    );
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const categories = parseCategories(params.category);
  const filters: BrowseFilters = {
    region: first(params.region),
    province: first(params.province),
    city: first(params.city),
    type: (first(params.type) as ListingType | "all" | undefined) ?? "all",
    brand: first(params.brand),
    categories,
    status: (first(params.status) as ListingStatus | "all" | undefined) ?? "all",
    sort:
      (first(params.sort) as BrowseFilters["sort"] | undefined) ?? "newest",
    q: first(params.q),
  };

  const supabase = await createClient();
  const [{ listings, count }, reference, userRes] = await Promise.all([
    fetchListings(supabase, filters),
    loadDirectoryReferenceData(supabase),
    supabase.auth.getUser(),
  ]);

  const user = userRes.data.user;
  let favoriteIds = new Set<string>();
  if (user) {
    const { data: favs } = await supabase
      .from("favorites")
      .select("listing_id")
      .eq("user_id", user.id);
    favoriteIds = new Set((favs ?? []).map((f) => f.listing_id));
  }

  const activeBits = [
    filters.region && "location",
    filters.type && filters.type !== "all" && "listing type",
    categories.length > 0 && "brand category",
    filters.brand && "brand",
    filters.status && filters.status !== "all" && "status",
  ].filter(Boolean);

  return (
    <div className="mx-auto max-w-6xl px-4 py-4 pb-24 lg:py-8">
      <div className="mb-4 space-y-1 lg:mb-6">
        <h1 className="font-display text-2xl tracking-tight sm:text-3xl">
          Browse bottles
        </h1>
        <p className="text-sm text-muted-foreground">
          P1 for sale and P2 for trade across Metro Manila and the provinces.
        </p>
      </div>

      <div className="lg:grid lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-8">
        <Suspense
          fallback={
            <div className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
              Loading filters…
            </div>
          }
        >
          <DirectoryFilters
            regions={reference.regions}
            provinces={reference.provinces}
            cities={reference.cities}
            brands={reference.brands}
            count={count}
          />
        </Suspense>

        <section className="mt-4 lg:mt-0">
          {listings.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center">
              <p className="font-medium">No listings match these filters.</p>
              <p className="mt-2 text-sm text-muted-foreground">
                {activeBits.length > 0
                  ? `Active filters: ${activeBits.join(", ")}. Clear them to see more bottles.`
                  : "Be the first to list a bottle."}
              </p>
              <Link
                href="/"
                className="mt-4 inline-flex text-sm font-medium text-accent underline-offset-4 hover:underline"
              >
                Reset filters
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-3 xl:gap-4">
              {listings.map((listing) => (
                <ListingCard
                  key={listing.id}
                  listing={listing}
                  favorited={user ? favoriteIds.has(listing.id) : false}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
