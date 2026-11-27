import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground",
        secondary: "border-transparent bg-muted text-foreground",
        outline: "border-border bg-transparent text-foreground",
        gold: "border-[color:var(--badge-p1-border)] bg-[color:var(--badge-p1-bg)] text-[color:var(--badge-p1-fg)]",
        accent: "border-transparent bg-accent text-accent-foreground",
        destructive:
          "border-transparent bg-destructive text-destructive-foreground",
        p1: "border-[color:var(--badge-p1-border)] bg-[color:var(--badge-p1-bg)] text-[color:var(--badge-p1-fg)]",
        p2: "border-[color:var(--badge-p2-border)] bg-[color:var(--badge-p2-bg)] text-[color:var(--badge-p2-fg)]",
        available:
          "border-transparent bg-[color:var(--badge-available-bg)] text-[color:var(--badge-available-fg)]",
        reserved:
          "border-transparent bg-[color:var(--badge-reserved-bg)] text-[color:var(--badge-reserved-fg)]",
        sold: "border-transparent bg-[color:var(--badge-sold-bg)] text-[color:var(--badge-sold-fg)]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
