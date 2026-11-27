import Link from "next/link";

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="mt-auto border-t border-border bg-card">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-md space-y-2">
          <p className="font-display text-lg tracking-tight">JuiceLebl</p>
          <p className="text-sm text-muted-foreground">
            A peer-to-peer marketplace for second-hand perfume in the Philippines.
            JuiceLebl does not sell bottles, hold funds, or guarantee authenticity.
          </p>
          <p className="text-xs text-muted-foreground">
            © {year} JuiceLebl. All rights reserved.
          </p>
        </div>

        <nav
          aria-label="Legal"
          className="flex flex-wrap gap-x-4 gap-y-2 text-sm"
        >
          <Link
            href="/terms"
            className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            Terms of Use
          </Link>
          <Link
            href="/privacy"
            className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            Privacy Policy
          </Link>
          <Link
            href="/community"
            className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            Community Guidelines
          </Link>
        </nav>
      </div>
    </footer>
  );
}
