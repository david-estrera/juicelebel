import { notFound, redirect } from "next/navigation";

import { ListingForm } from "@/components/listing-form";
import { fetchListingById } from "@/lib/listings";
import { loadListingFormReferenceData } from "@/lib/reference-data";
import { createClient } from "@/lib/supabase/server";
import type { Listing } from "@/lib/types";

export const metadata = { title: "Edit listing" };

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function EditListingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect(`/sign-in?next=${encodeURIComponent(`/listings/${id}/edit`)}`);

  const [listingRow, reference] = await Promise.all([
    fetchListingById(supabase, id),
    loadListingFormReferenceData(supabase),
  ]);

  const listing = listingRow as unknown as Listing | null;
  // Not found, or not the owner: don't reveal that the listing exists.
  if (!listing || listing.seller_id !== user.id) notFound();

  return (
    <ListingForm
      mode="edit"
      userId={user.id}
      brands={reference.brands}
      regions={reference.regions}
      provinces={reference.provinces}
      cities={reference.cities}
      initialListing={listing}
    />
  );
}
