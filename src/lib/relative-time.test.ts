import { describe, expect, it } from "vitest";
import { formatRelativeTime } from "@/lib/utils";

describe("formatRelativeTime", () => {
  const now = Date.parse("2026-11-27T12:00:00.000Z");

  it("formats recent times", () => {
    expect(formatRelativeTime("2026-11-27T11:59:30.000Z", now)).toBe("just now");
    expect(formatRelativeTime("2026-11-27T11:40:00.000Z", now)).toBe("20m ago");
    expect(formatRelativeTime("2026-11-27T09:00:00.000Z", now)).toBe("3h ago");
    expect(formatRelativeTime("2026-11-25T12:00:00.000Z", now)).toBe("2d ago");
  });
});
