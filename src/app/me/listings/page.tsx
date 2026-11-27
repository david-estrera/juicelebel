import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Drop,
  Plus,
  PencilSimple,
  UserCircle,
} from "@phosphor-icons/react/dist/ssr";

import { DeleteListingButton } from "@/components/delete-listing-button";
import { SignOutButton } from "@/components/sign-out-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { photoPublicUrl } from "@/lib/listings";
import { createClient } from "@/lib/supabase/server";
import { STATUS_LABELS, type Listing } from "@/lib/types";
import { formatPhp } from "@/lib/utils";

export const metadata = { title: "My listings" };

export default async function MyListingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/sign-in?next=/me/listings");

  const { data, error } = await supabase
    .from("listings")
    .select(
      `
      id, listing_type, price_php, fragrance_name, concentration, volume_ml,
      status, juice_percentage, created_at,
      brands (name),
      cities (name),
      listing_photos (storage_path, is_primary, sort_order)
    `,
    )
    .eq("seller_id", user.id)
    .eq("is_deleted", false)
    .order("created_at", { ascending: false });

  if (error) throw error;
  const listings = (data ?? []) as unknown as Listing[];

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 pb-24 sm:py-8">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl tracking-tight sm:text-3xl">
            My listings
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {listings.length} {listings.length === 1 ? "listing" : "listings"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild size="sm" className="gap-1.5">
            <Link href="/listings/new">
              <Plus className="size-4" weight="bold" aria-hidden />
              New listing
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <Link href="/me/profile">
              <UserCircle className="size-4" aria-hidden />
              Profile
            </Link>
          </Button>
          <SignOutButton size="sm" />
        </div>
      </div>

      {listings.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center">
          <p className="font-medium">You have no listings yet.</p>
          <p className="mt-2 text-sm text-muted-foreground">
            List a bottle for sale (P1) or trade (P2) in a couple of minutes.
          </p>
          <Button asChild className="mt-4">
            <Link href="/listings/new">List a bottle</Link>
          </Button>
        </div>
      ) : (
        <ul className="grid gap-3">
          {listings.map((listing) => {
            const photo =
              listing.listing_photos?.find((p) => p.is_primary) ??
              [...(listing.listing_photos ?? [])].sort(
                (a, b) => a.sort_order - b.sort_order,
              )[0];
            const brandName = listing.brands?.name ?? "";
            const isSale = listing.listing_type === "p1";
            return (
              <li
                key={listing.id}
                className="flex gap-3 rounded-xl border border-border bg-card p-3 shadow-sm"
              >
                <Link
                  href={`/listings/${listing.id}`}
                  className="relative block size-20 shrink-0 overflow-hidden rounded-lg bg-stone-900 sm:size-24"
                  tabIndex={-1}
                  aria-hidden
                >
                  {photo ? (
                    <Image
                      src={photoPublicUrl(photo.storage_path)}
                      alt=""
                      fill
                      sizes="96px"
                      className="object-cover"
                    />
                  ) : (
                    <span className="flex size-full items-center justify-center text-stone-500">
                      <Drop className="size-8" weight="light" />
                    </span>
                  )}
                </Link>

                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge
                      variant={
                        listing.status === "available"
                          ? "secondary"
                          : listing.status === "reserved"
                            ? "gold"
                            : "destructive"
                      }
                    >
                      {STATUS_LABELS[listing.status]}
                    </Badge>
                    <Badge variant="outline">{isSale ? "P1 · Sale" : "P2 · Trade"}</Badge>
                  </div>
                  <p className="truncate font-medium">
                    {brandName} {listing.fragrance_name}
                  </p>
                  <p className="truncate text-sm text-muted-foreground">
                    {listing.concentration} · {Number(listing.volume_ml)} ml
                    {isSale && listing.price_php !== null
                      ? ` · ${formatPhp(listing.price_php)}`
                      : ""}
                    {listing.juice_percentage !== null
                      ? ` · ${Number(listing.juice_percentage)}% left`
                      : ""}
                  </p>
                  <div className="mt-auto flex flex-wrap gap-2 pt-1">
                    <Button asChild variant="outline" size="sm" className="gap-1.5">
                      <Link href={`/listings/${listing.id}/edit`}>
                        <PencilSimple className="size-4" aria-hidden />
                        Edit
                        <span className="sr-only">
                          {" "}
                          {brandName} {listing.fragrance_name}
                        </span>
                      </Link>
                    </Button>
                    <Button asChild variant="ghost" size="sm">
                      <Link href={`/listings/${listing.id}`}>
                        View
                        <span className="sr-only">
                          {" "}
                          {brandName} {listing.fragrance_name}
                        </span>
                      </Link>
                    </Button>
                    <DeleteListingButton
                      listingId={listing.id}
                      fragranceName={listing.fragrance_name}
                    />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
