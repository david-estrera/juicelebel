import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SignInButton } from "@/components/sign-in-button";

export const metadata = { title: "Sign in" };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect(params.next || "/");
  }

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-10">
      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
        <h1 className="font-display text-2xl tracking-tight">Welcome to JuiceLebl</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Sign in with Google to list bottles, save favorites, and message sellers on Messenger.
        </p>
        {params.error ? (
          <p className="mt-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
            Sign-in did not complete. Try again.
          </p>
        ) : null}
        <div className="mt-6">
          <SignInButton next={params.next || "/"} />
        </div>
        <p className="mt-4 text-center text-xs leading-relaxed text-muted-foreground">
          By signing in you agree to our{" "}
          <Link href="/terms" className="underline-offset-4 hover:underline">
            Terms of Use
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="underline-offset-4 hover:underline">
            Privacy Policy
          </Link>
          .
        </p>
        <p className="mt-6 text-center text-sm text-muted-foreground">
          <Link href="/" className="underline-offset-4 hover:underline">
            Back to browse
          </Link>
        </p>
      </div>
    </div>
  );
}
