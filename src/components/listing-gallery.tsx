"use client";

import * as React from "react";
import Image from "next/image";
import { Drop } from "@phosphor-icons/react";

import { JuiceOverlay } from "@/components/juice-overlay";
import { photoPublicUrl } from "@/lib/listings";
import type { ListingPhoto } from "@/lib/types";
import { cn } from "@/lib/utils";

type ListingGalleryProps = {
  /** Photos ordered with the primary photo first. */
  photos: ListingPhoto[];
  title: string;
  className?: string;
};

/**
 * Photo gallery for the listing page. Juice overlay only appears on photos
 * the seller explicitly marked.
 */
export function ListingGallery({ photos, title, className }: ListingGalleryProps) {
  const [activeId, setActiveId] = React.useState(photos[0]?.id ?? null);
  const active = photos.find((p) => p.id === activeId) ?? photos[0];

  if (!active) {
    return (
      <div
        className={cn(
          "flex aspect-[3/4] w-full items-center justify-center rounded-xl bg-stone-900 text-stone-500",
          className,
        )}
      >
        <Drop className="size-14" weight="light" aria-hidden />
        <span className="sr-only">No photos for this listing</span>
      </div>
    );
  }

  const activeIndex = photos.findIndex((p) => p.id === active.id);
  const url = photoPublicUrl(active.storage_path);
  const showJuice = Boolean(active.has_juice_mark);

  return (
    <div className={cn("grid gap-3", className)}>
      {showJuice ? (
        <JuiceOverlay
          imageUrl={url}
          alt={`${title}: bottle photo with juice level lines`}
          fullY={Number(active.full_y)}
          bottomY={Number(active.bottom_y)}
          currentY={Number(active.current_y)}
          downloadName={`juicelebl-${title.replace(/[^\w]+/g, "-").toLowerCase()}-juice.png`}
        />
      ) : (
        <div className="overflow-hidden rounded-xl bg-stone-900">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={url}
            alt={`${title}, photo ${activeIndex + 1} of ${photos.length}`}
            className="block h-auto w-full"
          />
        </div>
      )}

      {photos.length > 1 && (
        <ul className="flex gap-2 overflow-x-auto pb-1" aria-label="Listing photos">
          {photos.map((photo, index) => {
            const selected = photo.id === active.id;
            return (
              <li key={photo.id} className="shrink-0">
                <button
                  type="button"
                  aria-label={`Show photo ${index + 1} of ${photos.length}${photo.is_primary ? " (main)" : ""}${photo.has_juice_mark ? ", juice marked" : ""}`}
                  aria-pressed={selected}
                  onClick={() => setActiveId(photo.id)}
                  className={cn(
                    "relative block size-16 overflow-hidden rounded-lg border-2 bg-stone-900 outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:size-20",
                    selected
                      ? "border-primary"
                      : "border-transparent opacity-70 hover:opacity-100",
                  )}
                >
                  <Image
                    src={photoPublicUrl(photo.storage_path)}
                    alt=""
                    fill
                    sizes="80px"
                    className="object-cover"
                  />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
