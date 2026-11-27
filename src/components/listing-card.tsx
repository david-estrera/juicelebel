import Image from "next/image";
import Link from "next/link";
import {
  ArrowsLeftRight,
  Clock,
  Drop,
  MapPin,
  Tag,
} from "@phosphor-icons/react/dist/ssr";

import { FavoriteButton } from "@/components/favorite-button";
import { JuiceMeter, formatPercent } from "@/components/juice-meter";
import { Badge } from "@/components/ui/badge";
import { computeJuicePercentage } from "@/lib/juice";
import { photoPublicUrl } from "@/lib/listings";
import { STATUS_LABELS, type Listing, type ListingPhoto } from "@/lib/types";
import { cn, formatPhp, formatRelativeTime } from "@/lib/utils";

type ListingCardProps = {
  /** Listing with joined `brands`, `cities` and `listing_photos`. */
  listing: Listing;
  /**
   * Whether the signed-in user has saved this listing. When provided
   * (including `false`), a favorite button is rendered over the photo.
   * Omit to hide it.
   */
  favorited?: boolean;
  /** Pass true for above-the-fold cards to improve LCP. */
  priority?: boolean;
  className?: string;
};

function pickPrimaryPhoto(photos: ListingPhoto[] | undefined) {
  if (!photos || photos.length === 0) return null;
  return (
    photos.find((p) => p.is_primary) ??
    [...photos].sort((a, b) => a.sort_order - b.sort_order)[0]
  );
}

function statusVariant(status: Listing["status"]) {
  if (status === "available") return "available" as const;
  if (status === "reserved") return "reserved" as const;
  return "sold" as const;
}

export function ListingCard({
  listing,
  favorited,
  priority = false,
  className,
}: ListingCardProps) {
  const photo = pickPrimaryPhoto(listing.listing_photos);
  const juiceMarked = listing.listing_photos?.find((p) => p.has_juice_mark);
  // Juice is optional, from the marked photo's lines only (never a typed %).
  const juice = juiceMarked
    ? computeJuicePercentage({
        fullY: Number(juiceMarked.full_y),
        bottomY: Number(juiceMarked.bottom_y),
        currentY: Number(juiceMarked.current_y),
      })
    : listing.juice_percentage;
  const isSale = listing.listing_type === "p1";
  const brandName = listing.brands?.name ?? "Unknown brand";
  const cityName = listing.cities?.name ?? null;
  const unavailable = listing.status === "sold";
  const title = `${brandName} ${listing.fragrance_name}`;
  const postedAgo = formatRelativeTime(listing.created_at);

  return (
    <article
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-lg border border-border bg-card text-card-foreground shadow-sm transition-shadow focus-within:ring-2 focus-within:ring-ring hover:shadow-md",
        className,
      )}
    >
      {/* Near-square image like marketplace product tiles */}
      <div className="relative aspect-square w-full overflow-hidden bg-[#241914]">
        {photo ? (
          <Image
            src={photoPublicUrl(photo.storage_path)}
            alt={title}
            fill
            sizes="(min-width: 1280px) 280px, (min-width: 640px) 33vw, 50vw"
            priority={priority}
            className={cn(
              "object-cover transition-transform duration-300 group-hover:scale-[1.02]",
              unavailable && "opacity-60 grayscale",
            )}
          />
        ) : (
          <div className="flex size-full items-center justify-center text-[#E6DFD5]/60">
            <Drop className="size-8" weight="light" aria-hidden />
            <span className="sr-only">No photo</span>
          </div>
        )}

        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-wrap items-end gap-1 bg-gradient-to-t from-black/45 to-transparent p-1.5 pt-5">
          {isSale ? (
            <Badge variant="p1" className="gap-0.5 px-1.5 py-0 text-[10px] shadow-sm">
              <Tag className="size-3" weight="bold" aria-hidden />
              P1
            </Badge>
          ) : (
            <Badge variant="p2" className="gap-0.5 px-1.5 py-0 text-[10px] shadow-sm">
              <ArrowsLeftRight className="size-3" weight="bold" aria-hidden />
              P2
            </Badge>
          )}
          <Badge
            variant={statusVariant(listing.status)}
            className="px-1.5 py-0 text-[10px] shadow-sm"
          >
            {STATUS_LABELS[listing.status]}
          </Badge>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-1 p-2 sm:p-2.5">
        <div className="flex items-start justify-between gap-1">
          <p className="min-w-0 truncate text-[10px] font-medium uppercase tracking-wide text-accent">
            {brandName}
          </p>
          {postedAgo ? (
            <p className="flex shrink-0 items-center gap-0.5 text-[10px] text-muted-foreground">
              <Clock className="size-3" aria-hidden />
              <time dateTime={listing.created_at}>{postedAgo}</time>
            </p>
          ) : null}
        </div>

        <h3 className="line-clamp-2 min-h-[2.25rem] font-display text-sm leading-snug tracking-tight text-foreground sm:text-[0.95rem]">
          <Link
            href={`/listings/${listing.id}`}
            className="outline-none after:absolute after:inset-0 after:content-['']"
          >
            {listing.fragrance_name}
          </Link>
        </h3>

        <p className="truncate text-[11px] text-muted-foreground">
          {listing.concentration} · {listing.volume_ml} ml
        </p>

        {juice !== null && (
          <div className="flex items-center gap-1.5" title="Juice remaining">
            <Drop className="size-3 shrink-0 text-accent" weight="fill" aria-hidden />
            <JuiceMeter percentage={juice} className="h-1 flex-1" />
            <span className="w-8 text-right text-[11px] font-medium tabular-nums text-accent">
              {formatPercent(juice)}%
            </span>
          </div>
        )}

        <div className="mt-auto flex items-end justify-between gap-1.5 pt-1">
          {cityName ? (
            <p className="flex min-w-0 items-center gap-0.5 text-[11px] text-muted-foreground">
              <MapPin className="size-3 shrink-0 text-vetiver" aria-hidden />
              <span className="truncate">{cityName}</span>
            </p>
          ) : (
            <span />
          )}

          {isSale && listing.price_php !== null ? (
            <p className="shrink-0 text-sm font-semibold tabular-nums text-accent sm:text-base">
              {formatPhp(listing.price_php)}
            </p>
          ) : !isSale ? (
            <p className="shrink-0 text-[11px] font-medium text-muted-foreground">
              Trade
            </p>
          ) : null}
        </div>
      </div>

      {favorited !== undefined && (
        <FavoriteButton
          listingId={listing.id}
          initialFavorited={favorited}
          className="absolute right-1 top-1 z-10 scale-90"
        />
      )}
    </article>
  );
}
