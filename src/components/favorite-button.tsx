"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { Heart } from "@phosphor-icons/react";

import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

type FavoriteButtonProps = {
  listingId: string;
  initialFavorited?: boolean;
  className?: string;
  /** "overlay" renders a round chip suited to sit on top of a photo. */
  variant?: "overlay" | "plain";
};

export function FavoriteButton({
  listingId,
  initialFavorited = false,
  className,
  variant = "overlay",
}: FavoriteButtonProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [favorited, setFavorited] = React.useState(initialFavorited);
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function toggle(event: React.MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (pending) return;

    setPending(true);
    setError(null);
    const previous = favorited;
    const supabase = createClient();

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push(`/sign-in?next=${encodeURIComponent(pathname || "/")}`);
        return;
      }

      const next = !favorited;
      setFavorited(next); // optimistic

      const result = next
        ? await supabase
            .from("favorites")
            .upsert(
              { user_id: user.id, listing_id: listingId },
              { onConflict: "user_id,listing_id", ignoreDuplicates: true },
            )
        : await supabase
            .from("favorites")
            .delete()
            .eq("user_id", user.id)
            .eq("listing_id", listingId);

      if (result.error) {
        setFavorited(!next);
        setError("Could not update your saved listings. Try again.");
        return;
      }
      router.refresh();
    } catch {
      setFavorited(previous);
      setError("Could not update your saved listings. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={toggle}
        aria-pressed={favorited}
        aria-label={favorited ? "Remove from saved listings" : "Save listing"}
        aria-busy={pending}
        className={cn(
          "inline-flex size-11 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-60",
          variant === "overlay"
            ? "bg-card/90 text-foreground shadow-sm backdrop-blur hover:bg-card"
            : "text-foreground hover:bg-muted",
          favorited && "text-primary",
          className,
        )}
      >
        <Heart
          className="size-5"
          weight={favorited ? "fill" : "regular"}
          aria-hidden
        />
      </button>
      <span role="status" aria-live="polite" className="sr-only">
        {error ?? ""}
      </span>
    </>
  );
}
