import Link from "next/link";
import { redirect } from "next/navigation";

import { ListingForm } from "@/components/listing-form";
import { loadListingFormReferenceData } from "@/lib/reference-data";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "List a bottle" };

export default async function NewListingPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/sign-in?next=/listings/new");

  const [reference, profileRes] = await Promise.all([
    loadListingFormReferenceData(supabase),
    supabase
      .from("profiles")
      .select("messenger_url")
      .eq("id", user.id)
      .maybeSingle(),
  ]);

  const hasProfileMessenger = !!profileRes.data?.messenger_url?.trim();

  return (
    <>
      {!hasProfileMessenger && (
        <div className="mx-auto max-w-2xl px-4 pt-6">
          <p
            role="status"
            className="rounded-xl border border-primary/30 bg-primary/10 px-4 py-3 text-sm"
          >
            Buyers contact you on Messenger.{" "}
            <Link
              href="/me/profile"
              className="font-medium text-primary underline underline-offset-2"
            >
              Add your Messenger link to your profile
            </Link>{" "}
            or set one on this listing.
          </p>
        </div>
      )}
      <ListingForm
        mode="create"
        userId={user.id}
        brands={reference.brands}
        regions={reference.regions}
        provinces={reference.provinces}
        cities={reference.cities}
      />
    </>
  );
}
