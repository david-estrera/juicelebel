import { describe, expect, it } from "vitest";
import { normalizeMessenger, resolveListingMessenger } from "@/lib/messenger";

describe("normalizeMessenger", () => {
  it("accepts bare handles", () => {
    expect(normalizeMessenger("fraghead.manila")).toEqual({
      ok: true,
      url: "https://m.me/fraghead.manila",
      handle: "fraghead.manila",
    });
  });

  it("normalizes facebook and m.me urls", () => {
    expect(normalizeMessenger("https://m.me/fraghead.manila").ok).toBe(true);
    expect(normalizeMessenger("https://www.facebook.com/fraghead.manila")).toEqual({
      ok: true,
      url: "https://m.me/fraghead.manila",
      handle: "fraghead.manila",
    });
  });

  it("accepts profile.php?id=", () => {
    expect(normalizeMessenger("https://facebook.com/profile.php?id=1234567890")).toEqual({
      ok: true,
      url: "https://m.me/1234567890",
      handle: "1234567890",
    });
  });

  it("rejects unsafe schemes and hosts", () => {
    expect(normalizeMessenger("javascript:alert(1)").ok).toBe(false);
    expect(normalizeMessenger("https://evil.com/fraghead").ok).toBe(false);
  });
});

describe("resolveListingMessenger", () => {
  it("prefers listing override over profile default", () => {
    expect(
      resolveListingMessenger("override.user", "https://m.me/profile.user"),
    ).toBe("https://m.me/override.user");
  });
});
