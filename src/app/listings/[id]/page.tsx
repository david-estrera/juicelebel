import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowsLeftRight,
  MapPin,
  PencilSimple,
  Tag,
  User,
} from "@phosphor-icons/react/dist/ssr";

import { DeleteListingButton } from "@/components/delete-listing-button";
import { FavoriteButton } from "@/components/favorite-button";
import { ListingGallery } from "@/components/listing-gallery";
import { MessengerButton } from "@/components/messenger-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { computeJuicePercentage } from "@/lib/juice";
import { fetchListingById } from "@/lib/listings";
import { resolveListingMessenger } from "@/lib/messenger";
import { createClient } from "@/lib/supabase/server";
import {
  PRESENTATION_LABELS,
  STATUS_LABELS,
  type Listing,
} from "@/lib/types";
import { cn, formatPhp } from "@/lib/utils";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const getListing = cache(async (id: string) => {
  if (!UUID_RE.test(id)) return null;
  const supabase = await createClient();
  const row = await fetchListingById(supabase, id);
  return (row as unknown as Listing | null) ?? null;
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const listing = await getListing(id);
  if (!listing) return { title: "Listing not found" };
  const title = `${listing.brands?.name ?? ""} ${listing.fragrance_name}`.trim();
  return {
    title,
    description: `${title} · ${listing.concentration} · ${listing.volume_ml} ml`,
  };
}

export default async function ListingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const listing = await getListing(id);
  if (!listing) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isOwner = !!user && user.id === listing.seller_id;

  let favorited = false;
  if (user) {
    const { data: fav } = await supabase
      .from("favorites")
      .select("listing_id")
      .eq("user_id", user.id)
      .eq("listing_id", listing.id)
      .maybeSingle();
    favorited = !!fav;
  }

  const photos = [...(listing.listing_photos ?? [])].sort((a, b) => {
    if (a.is_primary !== b.is_primary) return a.is_primary ? -1 : 1;
    return a.sort_order - b.sort_order;
  });

  const brandName = listing.brands?.name ?? "Unknown brand";
  const title = `${brandName} ${listing.fragrance_name}`;
  const isSale = listing.listing_type === "p1";
  const messengerUrl = resolveListingMessenger(
    listing.messenger_url,
    listing.profiles?.messenger_url,
  );
  const sellerName = listing.profiles?.display_name?.trim() || "Seller";

  const locationParts = [
    listing.cities?.name,
    listing.provinces?.name,
    listing.regions?.display_name,
  ].filter(Boolean) as string[];

  const juiceMarked = photos.find((p) => p.has_juice_mark);
  const juiceLeft = juiceMarked
    ? computeJuicePercentage({
        fullY: Number(juiceMarked.full_y),
        bottomY: Number(juiceMarked.bottom_y),
        currentY: Number(juiceMarked.current_y),
      })
    : listing.juice_percentage;

  const facts: Array<[string, string]> = [
    ["Concentration", listing.concentration],
    ["Size", `${Number(listing.volume_ml)} ml`],
    ["Presentation", PRESENTATION_LABELS[listing.presentation]],
  ];
  if (juiceLeft !== null && juiceLeft !== undefined) {
    facts.push(["Juice left", `${juiceLeft}%`]);
  }
  if (listing.batch_code) facts.push(["Batch code", listing.batch_code]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-4 pb-28 sm:py-8 sm:pb-10">
      <Link
        href="/"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Back to browse
      </Link>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-10">
        <ListingGallery photos={photos} title={title} />

        <div className="flex flex-col gap-5">
          <header className="grid gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {isSale ? (
                <Badge className="gap-1">
                  <Tag className="size-3.5" weight="bold" aria-hidden />
                  For sale
                </Badge>
              ) : (
                <Badge variant="outline" className="gap-1">
                  <ArrowsLeftRight className="size-3.5" weight="bold" aria-hidden />
                  For trade
                </Badge>
              )}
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
            </div>

            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium uppercase tracking-wide text-accent">
                  {brandName}
                </p>
                <h1 className="font-display text-3xl leading-tight tracking-tight">
                  {listing.fragrance_name}
                </h1>
              </div>
              <FavoriteButton
                listingId={listing.id}
                initialFavorited={favorited}
                variant="plain"
                className="shrink-0 border border-border"
              />
            </div>

            {isSale && listing.price_php !== null ? (
              <p className="text-2xl font-semibold tabular-nums">
                {formatPhp(listing.price_php)}
              </p>
            ) : null}
          </header>

          {isOwner && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-3">
              <p className="flex-1 text-sm text-muted-foreground">
                This is your listing.
              </p>
              <Button asChild variant="outline" size="sm" className="gap-1.5">
                <Link href={`/listings/${listing.id}/edit`}>
                  <PencilSimple className="size-4" aria-hidden />
                  Edit listing
                </Link>
              </Button>
              <DeleteListingButton
                listingId={listing.id}
                fragranceName={listing.fragrance_name}
              />
            </div>
          )}

          {listing.status === "sold" && (
            <p
              role="status"
              className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              This bottle has been sold.
            </p>
          )}

          {!isSale && (
            <section aria-labelledby="trade-heading" className="grid gap-1.5">
              <h2 id="trade-heading" className="text-sm font-medium">
                Looking to trade for
              </h2>
              <p className="whitespace-pre-line text-sm text-foreground">
                {listing.trade_preferences}
              </p>
              {listing.trade_value_notes && (
                <p className="whitespace-pre-line text-sm text-muted-foreground">
                  {listing.trade_value_notes}
                </p>
              )}
            </section>
          )}

          <section aria-labelledby="facts-heading">
            <h2 id="facts-heading" className="sr-only">
              Bottle facts
            </h2>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl border border-border bg-card p-4 text-sm">
              {facts.map(([label, value]) => (
                <div key={label} className="min-w-0">
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                  <dd className="mt-0.5 break-words font-medium">{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          {listing.condition_notes && (
            <section aria-labelledby="condition-heading" className="grid gap-1.5">
              <h2 id="condition-heading" className="text-sm font-medium">
                Condition notes
              </h2>
              <p className="whitespace-pre-line text-sm text-muted-foreground">
                {listing.condition_notes}
              </p>
            </section>
          )}

          <section aria-labelledby="location-heading" className="grid gap-1.5">
            <h2 id="location-heading" className="text-sm font-medium">
              Location
            </h2>
            <p className="flex items-start gap-1.5 text-sm">
              <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
              <span>{locationParts.join(", ") || "Philippines"}</span>
            </p>
            {listing.meetup_area && (
              <p className="pl-5.5 text-sm text-muted-foreground">
                Meetup: {listing.meetup_area}
              </p>
            )}
          </section>

          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <User className="size-4" aria-hidden />
            Listed by <span className="font-medium text-foreground">{sellerName}</span>
          </p>

          {!isOwner && (
            <div className="hidden sm:block">
              {messengerUrl ? (
                <MessengerButton url={messengerUrl} />
              ) : (
                <p className="text-sm text-muted-foreground">
                  This seller has not added a Messenger link yet.
                </p>
              )}
            </div>
          )}

          <p className="rounded-lg border border-border/80 bg-muted/40 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
            JuiceLebl is a classifieds board only — deals and payments are between
            you and the seller. Review items carefully. See{" "}
            <Link href="/terms" className="underline underline-offset-2 hover:text-foreground">
              Terms
            </Link>
            ,{" "}
            <Link href="/privacy" className="underline underline-offset-2 hover:text-foreground">
              Privacy
            </Link>
            , and{" "}
            <Link href="/community" className="underline underline-offset-2 hover:text-foreground">
              Community Guidelines
            </Link>
            .
          </p>
        </div>
      </div>

      {/* Mobile sticky contact bar */}
      {!isOwner && (
        <div
          className={cn(
            "fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 px-4 pt-3 backdrop-blur sm:hidden",
            "pb-[max(0.75rem,env(safe-area-inset-bottom))]",
          )}
        >
          {messengerUrl ? (
            <MessengerButton url={messengerUrl} className="w-full" />
          ) : (
            <p className="py-2 text-center text-sm text-muted-foreground">
              This seller has not added a Messenger link yet.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
