export type JuiceLines = {
  fullY: number;
  bottomY: number;
  currentY: number;
};

export function computeJuicePercentage({
  fullY,
  bottomY,
  currentY,
}: JuiceLines): number {
  const span = bottomY - fullY;
  if (span <= 0.02) return 0;
  const raw = ((bottomY - currentY) / span) * 100;
  return Math.min(100, Math.max(0, Math.round(raw * 10) / 10));
}

export function validateJuiceLines({
  fullY,
  bottomY,
  currentY,
}: JuiceLines): string | null {
  if (fullY < 0 || fullY > 1 || bottomY < 0 || bottomY > 1 || currentY < 0 || currentY > 1) {
    return "Juice lines must stay within the photo.";
  }
  if (!(fullY < currentY && currentY < bottomY)) {
    return "Keep Full above Current, and Current above Bottom.";
  }
  if (bottomY - fullY < 0.05) {
    return "Move Full and Bottom farther apart.";
  }
  return null;
}
