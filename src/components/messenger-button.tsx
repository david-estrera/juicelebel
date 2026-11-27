import { MessengerLogo } from "@phosphor-icons/react/dist/ssr";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type MessengerButtonProps = {
  /** Normalized Messenger URL (https://m.me/...). Renders nothing when empty. */
  url?: string | null;
  label?: string;
  className?: string;
};

/**
 * "Message Seller on Messenger" link. On mobile, place it inside a sticky
 * bottom bar and pass e.g. `className="w-full"`.
 */
export function MessengerButton({
  url,
  label = "Message Seller on Messenger",
  className,
}: MessengerButtonProps) {
  const href = url?.trim();
  if (!href || !/^https:\/\//i.test(href)) return null;

  return (
    <Button
      asChild
      size="lg"
      className={cn("h-12 w-full gap-2 sm:w-auto", className)}
    >
      <a href={href} target="_blank" rel="noopener noreferrer">
        <MessengerLogo className="size-5" weight="fill" aria-hidden />
        {label}
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    </Button>
  );
}
