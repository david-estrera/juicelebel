import Link from "next/link";
import { redirect } from "next/navigation";

import { ListingCard } from "@/components/listing-card";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import type { Listing } from "@/lib/types";

export const metadata = { title: "Saved listings" };

const SAVED_SELECT = `
  *,
  brands (id, name, slug, category, is_preset),
  regions (code, name, display_name, is_ncr),
  provinces (code, name),
  cities (code, name),
  listing_photos (*)
`;

export default async function SavedPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/sign-in?next=/saved");

  const { data: favs, error: favError } = await supabase
    .from("favorites")
    .select("listing_id, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });
  if (favError) throw favError;

  const ids = (favs ?? []).map((f) => f.listing_id as string);
  let listings: Listing[] = [];

  if (ids.length > 0) {
    const { data, error } = await supabase
      .from("listings")
      .select(SAVED_SELECT)
      .in("id", ids)
      .eq("is_deleted", false);
    if (error) throw error;
    const byId = new Map(
      ((data ?? []) as unknown as Listing[]).map((l) => [l.id, l]),
    );
    // Keep the most recently saved first; skip listings that were deleted.
    listings = ids.flatMap((id) => {
      const listing = byId.get(id);
      return listing ? [listing] : [];
    });
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 pb-24 sm:py-8">
      <div className="mb-6">
        <h1 className="font-display text-2xl tracking-tight sm:text-3xl">
          Saved listings
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {listings.length} saved {listings.length === 1 ? "bottle" : "bottles"}
        </p>
      </div>

      {listings.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center">
          <p className="font-medium">Nothing saved yet.</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Tap the heart on a bottle to keep it here.
          </p>
          <Button asChild className="mt-4">
            <Link href="/">Browse bottles</Link>
          </Button>
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-3 lg:gap-4">
          {listings.map((listing) => (
            <li key={listing.id} className="flex">
              <ListingCard listing={listing} favorited className="w-full" />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
