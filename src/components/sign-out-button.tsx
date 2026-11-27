"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { SignOut } from "@phosphor-icons/react";

import { Button, type ButtonProps } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

type SignOutButtonProps = Pick<ButtonProps, "variant" | "size" | "className">;

export function SignOutButton({
  variant = "outline",
  size,
  className,
}: SignOutButtonProps) {
  const router = useRouter();
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleSignOut() {
    if (pending) return;
    setPending(true);
    setError(null);
    const { error: signOutError } = await createClient().auth.signOut();
    if (signOutError) {
      setError("Could not sign out. Try again.");
      setPending(false);
      return;
    }
    router.push("/");
    router.refresh();
  }

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size={size}
        className={className}
        onClick={handleSignOut}
        disabled={pending}
      >
        <SignOut className="size-4" aria-hidden />
        {pending ? "Signing out…" : "Sign out"}
      </Button>
      <span role="status" aria-live="polite" className="sr-only">
        {error ?? ""}
      </span>
    </>
  );
}
