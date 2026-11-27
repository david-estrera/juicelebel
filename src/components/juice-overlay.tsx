import {
  JUICE_LINE_META,
  JuiceMeter,
  clampPercent,
  formatPercent,
  type JuiceLineKey,
} from "@/components/juice-meter";
import { cn } from "@/lib/utils";

type JuiceOverlayProps = {
  imageUrl: string;
  fullY: number;
  bottomY: number;
  currentY: number;
  juicePercentage: number;
  alt?: string;
  className?: string;
};

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** Read-only view of the three juice lines drawn over the bottle photo. */
export function JuiceOverlay({
  imageUrl,
  fullY,
  bottomY,
  currentY,
  juicePercentage,
  alt = "Bottle photo with juice level lines",
  className,
}: JuiceOverlayProps) {
  const lines: { key: JuiceLineKey; y: number }[] = [
    { key: "full", y: clamp01(fullY) },
    { key: "current", y: clamp01(currentY) },
    { key: "bottom", y: clamp01(bottomY) },
  ];
  const fillTop = clamp01(currentY);
  const fillHeight = Math.max(0, clamp01(bottomY) - fillTop);
  const pct = clampPercent(juicePercentage);

  return (
    <figure className={cn("w-full", className)}>
      <div className="relative w-full overflow-hidden rounded-xl bg-stone-900">
        {/* Plain <img>: line positions are fractions of the rendered image height. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={imageUrl} alt={alt} className="block h-auto w-full" />

        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bg-amber-300/25"
          style={{ top: `${fillTop * 100}%`, height: `${fillHeight * 100}%` }}
        />

        {lines.map(({ key, y }) => (
          <div
            key={key}
            aria-hidden
            className="pointer-events-none absolute inset-x-0"
            style={{ top: `${y * 100}%` }}
          >
            <div
              className={cn(
                "w-full border-t-2 shadow-[0_0_0_1px_rgba(0,0,0,0.45)]",
                JUICE_LINE_META[key].lineClass,
              )}
            />
            <span className="absolute left-2 top-1 inline-flex items-center gap-1.5 rounded-full bg-stone-900/85 px-2 py-0.5 text-xs font-medium text-white">
              <span
                className={cn("size-2 rounded-full", JUICE_LINE_META[key].swatchClass)}
              />
              {JUICE_LINE_META[key].label}
            </span>
          </div>
        ))}

        <div className="absolute bottom-3 right-3 rounded-lg bg-stone-900/85 px-3 py-1.5 text-white shadow-md">
          <span className="font-display text-2xl tabular-nums">
            {formatPercent(pct)}%
          </span>
          <span className="ml-1 text-xs text-stone-300">juice</span>
        </div>
      </div>

      <figcaption className="mt-3 flex items-center gap-3">
        <JuiceMeter percentage={pct} className="flex-1" />
        <span className="text-sm font-medium tabular-nums text-foreground">
          {formatPercent(pct)}% left
        </span>
      </figcaption>
    </figure>
  );
}
