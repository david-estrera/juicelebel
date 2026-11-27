import Image from "next/image";
import Link from "next/link";
import { Heart, Plus, User } from "@phosphor-icons/react/dist/ssr";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";

export async function SiteHeader() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4">
        <Link href="/" className="flex items-center gap-2.5" aria-label="JuiceLebl home">
          <Image
            src="/logo.jpg"
            alt="JuiceLebl"
            width={36}
            height={36}
            className="size-9 rounded-md object-cover"
            priority
          />
          <span className="hidden text-xs text-muted-foreground sm:inline">
            Filipino fragrance marketplace
          </span>
        </Link>

        <nav className="flex items-center gap-1 sm:gap-2">
          {user ? (
            <>
              <Button asChild variant="ghost" size="icon" aria-label="Saved listings">
                <Link href="/saved">
                  <Heart className="size-5" weight="regular" />
                </Link>
              </Button>
              <Button asChild variant="ghost" size="icon" aria-label="My listings">
                <Link href="/me/listings">
                  <User className="size-5" weight="regular" />
                </Link>
              </Button>
              <Button asChild size="sm" className="gap-1">
                <Link href="/listings/new">
                  <Plus className="size-4" weight="bold" />
                  <span className="hidden sm:inline">List a bottle</span>
                  <span className="sm:hidden">List</span>
                </Link>
              </Button>
            </>
          ) : (
            <Button asChild size="sm">
              <Link href="/sign-in">Sign in</Link>
            </Button>
          )}
        </nav>
      </div>
    </header>
  );
}
