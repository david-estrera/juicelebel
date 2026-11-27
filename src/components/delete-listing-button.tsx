"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Spinner, Trash } from "@phosphor-icons/react";

import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

const BUCKET = "listing-photos";

type DeleteListingButtonProps = {
  listingId: string;
  fragranceName: string;
  className?: string;
  size?: "sm" | "default" | "lg";
};

export function DeleteListingButton({
  listingId,
  fragranceName,
  className,
  size = "sm",
}: DeleteListingButtonProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    const confirmed = window.confirm(
      `Delete “${fragranceName}”? This permanently removes the listing, photos, and juice data from JuiceLebl. This cannot be undone.`,
    );
    if (!confirmed) return;

    setBusy(true);
    setError(null);
    const supabase = createClient();

    try {
      const { data: photos, error: photosError } = await supabase
        .from("listing_photos")
        .select("storage_path")
        .eq("listing_id", listingId);
      if (photosError) throw photosError;

      const paths = (photos ?? [])
        .map((p) => p.storage_path)
        .filter((path): path is string => Boolean(path));

      if (paths.length > 0) {
        const { error: storageError } = await supabase.storage
          .from(BUCKET)
          .remove(paths);
        if (storageError) throw storageError;
      }

      const { error: deleteError } = await supabase
        .from("listings")
        .delete()
        .eq("id", listingId);
      if (deleteError) throw deleteError;

      router.push("/me/listings");
      router.refresh();
    } catch (err) {
      const message =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "Could not delete this listing. Try again.";
      setError(message);
      setBusy(false);
    }
  }

  return (
    <div className={className}>
      <Button
        type="button"
        variant="outline"
        size={size}
        disabled={busy}
        onClick={handleDelete}
        className="gap-1.5 border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
      >
        {busy ? (
          <Spinner className="size-4 animate-spin" aria-hidden />
        ) : (
          <Trash className="size-4" aria-hidden />
        )}
        {busy ? "Deleting…" : "Delete listing"}
      </Button>
      {error ? (
        <p className="mt-2 text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
