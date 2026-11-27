import { describe, expect, it } from "vitest";
import { computeJuicePercentage, validateJuiceLines } from "@/lib/juice";

describe("computeJuicePercentage", () => {
  it("computes mid-bottle juice", () => {
    expect(
      computeJuicePercentage({ fullY: 0.1, bottomY: 0.9, currentY: 0.5 }),
    ).toBe(50);
  });

  it("clamps to 0-100", () => {
    expect(
      computeJuicePercentage({ fullY: 0.2, bottomY: 0.8, currentY: 0.2 }),
    ).toBe(100);
    expect(
      computeJuicePercentage({ fullY: 0.2, bottomY: 0.8, currentY: 0.8 }),
    ).toBe(0);
  });
});

describe("validateJuiceLines", () => {
  it("requires ordered lines", () => {
    expect(
      validateJuiceLines({ fullY: 0.5, bottomY: 0.4, currentY: 0.45 }),
    ).toBeTruthy();
    expect(
      validateJuiceLines({ fullY: 0.15, bottomY: 0.85, currentY: 0.4 }),
    ).toBeNull();
  });
});
