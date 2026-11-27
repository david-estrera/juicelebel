import { formatPercent } from "@/components/juice-meter";
import { computeJuicePercentage, type JuiceLines } from "@/lib/juice";

const LINE_COLORS = {
  full: "#00a8e8",
  current: "#65b828",
  bottom: "#e04848",
} as const;

const LINE_LABELS = {
  full: "Full",
  current: "Current",
  bottom: "Bottom",
} as const;

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    // Needed so canvas export works for Supabase public URLs.
    if (!url.startsWith("blob:") && !url.startsWith("data:")) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(new Error("Could not load this photo for download."));
    img.src = url;
  });
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * Renders the bottle photo with juice fill, Full/Current/Bottom lines,
 * labels, and the computed JL% badge into a PNG blob.
 */
export async function renderMarkedJuiceImage(
  imageUrl: string,
  lines: JuiceLines,
  juicePercentage?: number,
): Promise<Blob> {
  const img = await loadImage(imageUrl);
  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;
  if (!width || !height) {
    throw new Error("Photo has no dimensions.");
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser cannot export marked photos.");

  ctx.drawImage(img, 0, 0, width, height);

  const fullY = Math.min(1, Math.max(0, lines.fullY));
  const bottomY = Math.min(1, Math.max(0, lines.bottomY));
  const currentY = Math.min(1, Math.max(0, lines.currentY));
  const pct =
    juicePercentage ??
    computeJuicePercentage({ fullY, bottomY, currentY });

  // Juice fill tint between current and bottom.
  const fillTop = currentY * height;
  const fillHeight = Math.max(0, bottomY * height - fillTop);
  if (fillHeight > 0) {
    ctx.fillStyle = "rgba(251, 191, 36, 0.25)";
    ctx.fillRect(0, fillTop, width, fillHeight);
  }

  const scale = Math.max(1, Math.min(width, height) / 900);
  const lineWidth = Math.max(2, 3 * scale);
  const fontSize = Math.max(12, Math.round(14 * scale));
  const pad = Math.max(8, Math.round(10 * scale));
  const swatch = Math.max(6, Math.round(8 * scale));

  const drawLine = (
    key: keyof typeof LINE_COLORS,
    yFrac: number,
  ) => {
    const y = yFrac * height;
    const color = LINE_COLORS[key];

    if (key === "current") {
      ctx.strokeStyle = "rgba(255,255,255,0.95)";
      ctx.lineWidth = lineWidth + 3 * scale;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();

    const label = LINE_LABELS[key];
    ctx.font = `600 ${fontSize}px system-ui, sans-serif`;
    const textW = ctx.measureText(label).width;
    const pillW = swatch + pad * 2.5 + textW;
    const pillH = fontSize + pad;
    const pillX = pad;
    const pillY = y + pad * 0.4;

    ctx.fillStyle = "rgba(28, 25, 23, 0.9)";
    roundRect(ctx, pillX, pillY, pillW, pillH, pillH / 2);
    ctx.fill();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(
      pillX + pad + swatch / 2,
      pillY + pillH / 2,
      swatch / 2,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    if (key === "current") {
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = Math.max(1, scale);
      ctx.stroke();
    }

    ctx.fillStyle = "#fff";
    ctx.textBaseline = "middle";
    ctx.fillText(
      label,
      pillX + pad + swatch + pad * 0.6,
      pillY + pillH / 2,
    );
  };

  drawLine("full", fullY);
  drawLine("current", currentY);
  drawLine("bottom", bottomY);

  // JL% badge
  const badgeText = `${formatPercent(pct)}%`;
  const badgeSub = "juice";
  const badgeFont = Math.max(22, Math.round(32 * scale));
  const subFont = Math.max(10, Math.round(12 * scale));
  ctx.font = `600 ${badgeFont}px Georgia, "Times New Roman", serif`;
  const badgeMainW = ctx.measureText(badgeText).width;
  ctx.font = `500 ${subFont}px system-ui, sans-serif`;
  const badgeSubW = ctx.measureText(badgeSub).width;
  const badgeW = Math.max(badgeMainW, badgeSubW) + pad * 2.4;
  const badgeH = badgeFont + subFont + pad * 1.6;
  const badgeX = width - badgeW - pad * 1.2;
  const badgeY = height - badgeH - pad * 1.2;

  ctx.fillStyle = "rgba(28, 25, 23, 0.88)";
  roundRect(ctx, badgeX, badgeY, badgeW, badgeH, Math.max(8, 10 * scale));
  ctx.fill();

  ctx.fillStyle = "#fff";
  ctx.font = `600 ${badgeFont}px Georgia, "Times New Roman", serif`;
  ctx.textBaseline = "top";
  ctx.fillText(badgeText, badgeX + pad * 1.1, badgeY + pad * 0.55);
  ctx.fillStyle = "#d6d3d1";
  ctx.font = `500 ${subFont}px system-ui, sans-serif`;
  ctx.fillText(
    badgeSub,
    badgeX + pad * 1.1,
    badgeY + pad * 0.55 + badgeFont * 0.95,
  );

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), "image/png"),
  );
  if (!blob) throw new Error("Could not export the marked photo.");
  return blob;
}

export async function downloadMarkedJuiceImage(
  imageUrl: string,
  lines: JuiceLines,
  fileName = "juicelebl-juice-mark.png",
  juicePercentage?: number,
): Promise<void> {
  const blob = await renderMarkedJuiceImage(
    imageUrl,
    lines,
    juicePercentage,
  );
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = fileName;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}
