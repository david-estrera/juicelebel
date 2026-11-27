import { cn } from "@/lib/utils";

export type JuiceLineKey = "full" | "bottom" | "current";

/** Shared metadata for the three juice lines (estimator + overlay). */
export const JUICE_LINE_META: Record<
  JuiceLineKey,
  { label: string; hint: string; lineClass: string; swatchClass: string }
> = {
  full: {
    label: "Full",
    hint: "Top of the liquid when the bottle was full",
    lineClass: "border-[color:var(--juice-full)]",
    swatchClass: "bg-[color:var(--juice-full)]",
  },
  current: {
    label: "Current",
    hint: "Where the liquid sits now",
    lineClass:
      "border-[color:var(--juice-current)] shadow-[0_0_0_2px_rgba(255,255,255,0.95)]",
    swatchClass: "bg-[color:var(--juice-current)] ring-2 ring-white",
  },
  bottom: {
    label: "Bottom",
    hint: "Bottom of the usable liquid area",
    lineClass: "border-[color:var(--juice-bottom)]",
    swatchClass: "bg-[color:var(--juice-bottom)]",
  },
};

export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, value));
}

export function formatPercent(value: number): string {
  const rounded = Math.round(clampPercent(value) * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

type JuiceMeterProps = {
  percentage: number;
  className?: string;
  /** Accessible name for the meter. */
  label?: string;
};

/** Horizontal amber meter, purely presentational. */
export function JuiceMeter({
  percentage,
  className,
  label = "Juice remaining",
}: JuiceMeterProps) {
  const pct = clampPercent(percentage);
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      aria-valuetext={`${formatPercent(pct)} percent`}
      className={cn(
        "h-2 w-full overflow-hidden rounded-full bg-[color:var(--surface-border)]",
        className,
      )}
    >
      <div
        className="h-full rounded-full bg-accent"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
