"use client";

import * as React from "react";
import {
  CaretDown,
  CaretUp,
  DownloadSimple,
  Drop,
  Spinner,
  Warning,
} from "@phosphor-icons/react";

import {
  JUICE_LINE_META,
  JuiceMeter,
  clampPercent,
  formatPercent,
  type JuiceLineKey,
} from "@/components/juice-meter";
import { Button } from "@/components/ui/button";
import { downloadMarkedJuiceImage } from "@/lib/juice-export";
import {
  computeJuicePercentage,
  validateJuiceLines,
  type JuiceLines,
} from "@/lib/juice";
import { cn } from "@/lib/utils";

export type JuiceEstimatorValue = JuiceLines & {
  juicePercentage: number;
  /** Always false — JL% is derived from the lines only. */
  manuallyTuned: false;
};

type JuiceEstimatorProps = {
  imageUrl: string;
  fullY: number;
  bottomY: number;
  currentY: number;
  onChange: (value: JuiceEstimatorValue) => void;
  alt?: string;
  className?: string;
  downloadName?: string;
};

const NUDGE_STEP = 0.005;
const KEY_STEP = 0.005;
const KEY_STEP_LARGE = 0.02;

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const round4 = (n: number) => Math.round(n * 10000) / 10000;

const LINE_ORDER: JuiceLineKey[] = ["full", "current", "bottom"];

const KEY_TO_PROP = {
  full: "fullY",
  bottom: "bottomY",
  current: "currentY",
} as const satisfies Record<JuiceLineKey, keyof JuiceLines>;

export function JuiceEstimator({
  imageUrl,
  fullY,
  bottomY,
  currentY,
  onChange,
  alt = "Bottle photo. Drag the lines to mark the juice level.",
  className,
  downloadName = "juicelebl-juice-mark.png",
}: JuiceEstimatorProps) {
  const stageRef = React.useRef<HTMLDivElement>(null);
  const [activeKey, setActiveKey] = React.useState<JuiceLineKey | null>(null);
  const [downloading, setDownloading] = React.useState(false);
  const [downloadError, setDownloadError] = React.useState<string | null>(null);
  // Distance between the pointer and the line center when a drag starts, so the line does not jump.
  const dragOffsetRef = React.useRef(0);

  const lines: JuiceLines = { fullY, bottomY, currentY };
  const error = validateJuiceLines(lines);
  const pct = clampPercent(computeJuicePercentage(lines));

  const emitLines = React.useCallback(
    (key: JuiceLineKey, y: number) => {
      const nextLines: JuiceLines = {
        fullY,
        bottomY,
        currentY,
        [KEY_TO_PROP[key]]: round4(clamp01(y)),
      };
      onChange({
        ...nextLines,
        juicePercentage: computeJuicePercentage(nextLines),
        manuallyTuned: false,
      });
    },
    [bottomY, currentY, fullY, onChange],
  );

  function yFromPointer(clientY: number): number | null {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.height === 0) return null;
    return clamp01((clientY - rect.top) / rect.height);
  }

  function handlePointerDown(
    event: React.PointerEvent<HTMLDivElement>,
    key: JuiceLineKey,
  ) {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.focus();
    setActiveKey(key);
    const y = yFromPointer(event.clientY);
    dragOffsetRef.current = y === null ? 0 : lines[KEY_TO_PROP[key]] - y;
  }

  function handlePointerMove(
    event: React.PointerEvent<HTMLDivElement>,
    key: JuiceLineKey,
  ) {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const y = yFromPointer(event.clientY);
    if (y !== null) emitLines(key, y + dragOffsetRef.current);
  }

  function handlePointerUp(event: React.PointerEvent<HTMLDivElement>) {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setActiveKey(null);
  }

  function handleKeyDown(
    event: React.KeyboardEvent<HTMLDivElement>,
    key: JuiceLineKey,
  ) {
    const step = event.shiftKey ? KEY_STEP_LARGE : KEY_STEP;
    const current = lines[KEY_TO_PROP[key]];
    if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
      event.preventDefault();
      emitLines(key, current - step);
    } else if (event.key === "ArrowDown" || event.key === "ArrowRight") {
      event.preventDefault();
      emitLines(key, current + step);
    } else if (event.key === "Home") {
      event.preventDefault();
      emitLines(key, 0);
    } else if (event.key === "End") {
      event.preventDefault();
      emitLines(key, 1);
    }
  }

  function nudge(key: JuiceLineKey, direction: -1 | 1) {
    emitLines(key, lines[KEY_TO_PROP[key]] + direction * NUDGE_STEP);
  }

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

  const fillTop = clamp01(currentY);
  const fillHeight = Math.max(0, clamp01(bottomY) - fillTop);

  return (
    <div className={cn("flex flex-col gap-5", className)}>
      {/* Stage */}
      <div className="mx-auto w-full max-w-md">
        <div
          ref={stageRef}
          className="relative w-full select-none overflow-hidden rounded-xl bg-stone-900"
        >
          {/* Plain <img>: supports blob: previews and keeps line math tied to rendered height. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageUrl}
            alt={alt}
            draggable={false}
            className="pointer-events-none block h-auto w-full"
          />

          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bg-amber-300/25"
            style={{ top: `${fillTop * 100}%`, height: `${fillHeight * 100}%` }}
          />

          {LINE_ORDER.map((key) => {
            const y = clamp01(lines[KEY_TO_PROP[key]]);
            const meta = JUICE_LINE_META[key];
            const isActive = activeKey === key;
            return (
              <div
                key={key}
                role="slider"
                tabIndex={0}
                aria-label={`${meta.label} line`}
                aria-orientation="vertical"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(y * 100)}
                aria-valuetext={`${Math.round(y * 100)} percent from the top of the photo`}
                onPointerDown={(e) => handlePointerDown(e, key)}
                onPointerMove={(e) => handlePointerMove(e, key)}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onKeyDown={(e) => handleKeyDown(e, key)}
                // Hit target is 44px tall and centered on the line.
                className={cn(
                  "group absolute inset-x-0 flex h-11 -translate-y-1/2 cursor-row-resize touch-none items-center outline-none",
                  isActive ? "z-20" : "z-10 focus-visible:z-20",
                )}
                style={{ top: `${y * 100}%` }}
              >
                <div
                  className={cn(
                    "w-full border-t-2 shadow-[0_0_0_1px_rgba(0,0,0,0.45)] transition-[border-width]",
                    meta.lineClass,
                    isActive && "border-t-[3px]",
                    "group-focus-visible:border-t-[3px]",
                  )}
                />
                <span
                  className={cn(
                    "absolute left-2 top-0 inline-flex items-center gap-1.5 rounded-full bg-stone-900/90 px-2.5 py-1 text-xs font-medium text-white",
                    "group-focus-visible:ring-2 group-focus-visible:ring-amber-300",
                  )}
                >
                  <span className={cn("size-2 rounded-full", meta.swatchClass)} />
                  {meta.label}
                </span>
                <span
                  aria-hidden
                  className="absolute right-2 top-1/2 h-6 w-9 -translate-y-1/2 rounded-full border border-white/70 bg-stone-900/80 shadow-md"
                >
                  <span className="absolute left-1/2 top-1/2 h-0.5 w-4 -translate-x-1/2 -translate-y-1/2 bg-white/80" />
                </span>
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Drag a line, use arrow keys (Shift for bigger steps), or use the
          nudge buttons below. Juice % comes only from these lines.
        </p>
      </div>

      {/* Result */}
      <div className="rounded-xl border border-border bg-card p-4">
        <div className="flex items-center gap-4">
          <div className="flex shrink-0 items-baseline gap-1">
            <Drop className="size-5 self-center text-accent" weight="fill" aria-hidden />
            <span
              className="font-display text-4xl tabular-nums leading-none text-foreground"
              aria-live="polite"
              aria-atomic="true"
            >
              {formatPercent(pct)}
              <span className="text-xl text-muted-foreground">%</span>
            </span>
          </div>
          <div className="flex-1">
            <JuiceMeter percentage={pct} className="h-3" />
            <p className="mt-1.5 text-xs text-muted-foreground">
              Calculated from Full / Current / Bottom — not editable as a number
            </p>
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            <Warning className="mt-0.5 size-4 shrink-0" weight="bold" aria-hidden />
            {error}
          </p>
        )}

        <div className="mt-4">
          <Button
            type="button"
            variant="outline"
            className="gap-2"
            disabled={downloading || Boolean(error)}
            onClick={handleDownload}
          >
            {downloading ? (
              <Spinner className="size-4 animate-spin" aria-hidden />
            ) : (
              <DownloadSimple className="size-4" aria-hidden />
            )}
            {downloading ? "Preparing…" : "Download marked photo"}
          </Button>
          {downloadError ? (
            <p className="mt-2 text-sm text-destructive" role="alert">
              {downloadError}
            </p>
          ) : null}
        </div>
      </div>

      {/* Nudge controls */}
      <div className="grid gap-2" role="group" aria-label="Fine-tune lines">
        {LINE_ORDER.map((key) => {
          const meta = JUICE_LINE_META[key];
          const value = lines[KEY_TO_PROP[key]];
          return (
            <div
              key={key}
              className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-3 py-1.5"
            >
              <div className="flex min-w-0 items-center gap-2">
                <span
                  aria-hidden
                  className={cn(
                    "size-3 shrink-0 rounded-full border border-stone-400",
                    meta.swatchClass,
                  )}
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">{meta.label}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {(value * 100).toFixed(1)}% from top
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={`Move ${meta.label} line up`}
                  onClick={() => nudge(key, -1)}
                  disabled={value <= 0}
                >
                  <CaretUp className="size-5" weight="bold" aria-hidden />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={`Move ${meta.label} line down`}
                  onClick={() => nudge(key, 1)}
                  disabled={value >= 1}
                >
                  <CaretDown className="size-5" weight="bold" aria-hidden />
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
