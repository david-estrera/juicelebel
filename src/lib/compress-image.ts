/** Max long-edge for listing photos (keeps uploads reliable on mobile data). */
const MAX_EDGE = 1600;
/** Prefer staying under storage limits and flaky mobile connections. */
const TARGET_BYTES = 1_200_000;
const MIN_QUALITY = 0.55;
const START_QUALITY = 0.82;

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

export function normalizeImageMime(type: string, fileName = ""): string | null {
  const lower = type.toLowerCase().trim();
  if (ALLOWED_TYPES.has(lower)) {
    return lower === "image/jpg" ? "image/jpeg" : lower;
  }
  if (!lower || lower === "application/octet-stream") {
    const ext = fileName.split(".").pop()?.toLowerCase();
    if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
    if (ext === "png") return "image/png";
    if (ext === "webp") return "image/webp";
  }
  return null;
}

function loadImage(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read this image. Try a different photo."));
    };
    img.src = url;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Could not compress this photo."));
          return;
        }
        resolve(blob);
      },
      type,
      quality,
    );
  });
}

/**
 * Downscale and re-encode phone photos so Storage uploads succeed on mobile
 * networks. Returns a JPEG File under ~1.2 MB when possible.
 */
export async function compressListingPhoto(file: File): Promise<File> {
  const mime = normalizeImageMime(file.type, file.name) ?? "image/jpeg";

  // Already small enough — skip work (still normalize mime for upload).
  if (file.size <= TARGET_BYTES && mime === file.type && file.type === "image/jpeg") {
    return file;
  }

  const img = await loadImage(file);
  const longest = Math.max(img.naturalWidth, img.naturalHeight);
  const scale = longest > MAX_EDGE ? MAX_EDGE / longest : 1;
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("This browser cannot prepare photos for upload.");
  }
  ctx.drawImage(img, 0, 0, width, height);

  let quality = START_QUALITY;
  let blob = await canvasToBlob(canvas, "image/jpeg", quality);
  while (blob.size > TARGET_BYTES && quality > MIN_QUALITY) {
    quality = Math.max(MIN_QUALITY, quality - 0.09);
    blob = await canvasToBlob(canvas, "image/jpeg", quality);
  }

  // If compression somehow grew the file (rare for PNG screenshots), keep original
  // when it already fits storage; otherwise use the smaller of the two.
  if (blob.size >= file.size && file.size <= 5 * 1024 * 1024 && mime !== "image/png") {
    return new File([file], file.name, { type: mime, lastModified: file.lastModified });
  }

  const base = file.name.replace(/\.[^.]+$/, "") || "photo";
  return new File([blob], `${base}.jpg`, {
    type: "image/jpeg",
    lastModified: Date.now(),
  });
}
