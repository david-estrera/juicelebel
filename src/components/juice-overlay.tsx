"use client";

import * as React from "react";
import { DownloadSimple, Spinner } from "@phosphor-icons/react";

import {
  JUICE_LINE_META,
  JuiceMeter,
  clampPercent,
  formatPercent,
  type JuiceLineKey,
} from "@/components/juice-meter";
import { Button } from "@/components/ui/button";
import { downloadMarkedJuiceImage } from "@/lib/juice-export";
import { computeJuicePercentage } from "@/lib/juice";
import { cn } from "@/lib/utils";

type JuiceOverlayProps = {
  imageUrl: string;
  fullY: number;
  bottomY: number;
  currentY: number;
  /** Ignored for display math — JL% is always recomputed from the lines. */
  juicePercentage?: number;
  alt?: string;
  className?: string;
  downloadName?: string;
};

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** Read-only view of the three juice lines drawn over the bottle photo. */
export function JuiceOverlay({
  imageUrl,
  fullY,
  bottomY,
  currentY,
  alt = "Bottle photo with juice level lines",
  className,
  downloadName = "juicelebl-juice-mark.png",
}: JuiceOverlayProps) {
  const [downloading, setDownloading] = React.useState(false);
  const [downloadError, setDownloadError] = React.useState<string | null>(null);

  const lines = {
    fullY: clamp01(fullY),
    bottomY: clamp01(bottomY),
    currentY: clamp01(currentY),
  };
  const displayLines: { key: JuiceLineKey; y: number }[] = [
    { key: "full", y: lines.fullY },
    { key: "current", y: lines.currentY },
    { key: "bottom", y: lines.bottomY },
  ];
  const fillTop = lines.currentY;
  const fillHeight = Math.max(0, lines.bottomY - fillTop);
  const pct = clampPercent(computeJuicePercentage(lines));

  async function handleDownload() {
    setDownloading(true);
    setDownloadError(null);
    try {
      await downloadMarkedJuiceImage(imageUrl, lines, downloadName, pct);
    } catch (err) {
      const message =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "Could not download the marked photo.";
      setDownloadError(message);
    } finally {
      setDownloading(false);
    }
  }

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

        {displayLines.map(({ key, y }) => (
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

      <figcaption className="mt-3 flex flex-wrap items-center gap-3">
        <JuiceMeter percentage={pct} className="min-w-[8rem] flex-1" />
        <span className="text-sm font-medium tabular-nums text-foreground">
          {formatPercent(pct)}% left
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="gap-1.5"
          disabled={downloading}
          onClick={handleDownload}
        >
          {downloading ? (
            <Spinner className="size-4 animate-spin" aria-hidden />
          ) : (
            <DownloadSimple className="size-4" aria-hidden />
          )}
          Download
        </Button>
      </figcaption>
      {downloadError ? (
        <p className="mt-2 text-sm text-destructive" role="alert">
          {downloadError}
        </p>
      ) : null}
    </figure>
  );
}
