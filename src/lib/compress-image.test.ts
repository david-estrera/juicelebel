import { describe, expect, it } from "vitest";
import { normalizeImageMime } from "@/lib/compress-image";

describe("normalizeImageMime", () => {
  it("accepts common image types", () => {
    expect(normalizeImageMime("image/jpeg")).toBe("image/jpeg");
    expect(normalizeImageMime("image/jpg")).toBe("image/jpeg");
    expect(normalizeImageMime("image/png")).toBe("image/png");
    expect(normalizeImageMime("image/webp")).toBe("image/webp");
  });

  it("infers from filename when mime is empty", () => {
    expect(normalizeImageMime("", "bottle.JPG")).toBe("image/jpeg");
    expect(normalizeImageMime("application/octet-stream", "shot.png")).toBe(
      "image/png",
    );
  });

  it("rejects unsupported types", () => {
    expect(normalizeImageMime("image/heic", "x.heic")).toBeNull();
    expect(normalizeImageMime("application/pdf", "x.pdf")).toBeNull();
  });
});
