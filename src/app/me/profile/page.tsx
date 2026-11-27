import Link from "next/link";
import { redirect } from "next/navigation";

import { ProfileForm } from "@/components/profile-form";
import { SignOutButton } from "@/components/sign-out-button";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "My profile" };

export default async function ProfilePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/sign-in?next=/me/profile");

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, messenger_url")
    .eq("id", user.id)
    .maybeSingle();

  return (
    <div className="mx-auto max-w-lg px-4 py-6 sm:py-8">
      <div className="mb-6 flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl tracking-tight sm:text-3xl">
            My profile
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Signed in as {user.email}
          </p>
        </div>
        <SignOutButton size="sm" />
      </div>

      <p className="mb-6 text-sm">
        <Link
          href="/me/listings"
          className="text-primary underline-offset-4 hover:underline"
        >
          View my listings
        </Link>
      </p>

      <ProfileForm
        userId={user.id}
        initialDisplayName={profile?.display_name ?? null}
        initialMessengerUrl={profile?.messenger_url ?? null}
      />
    </div>
  );
}
