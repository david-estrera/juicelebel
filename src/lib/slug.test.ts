import { describe, expect, it } from "vitest";
import { slugifyBrand } from "@/lib/slug";

describe("slugifyBrand", () => {
  it("normalizes casing and punctuation", () => {
    expect(slugifyBrand("Siáge Fragrances")).toBe("siage-fragrances");
    expect(slugifyBrand("SAFF & Co.")).toBe("saff-and-co");
  });

  it("maps common aliases", () => {
    expect(slugifyBrand("YSL")).toBe("yves-saint-laurent");
    expect(slugifyBrand("JPG")).toBe("jean-paul-gaultier");
    expect(slugifyBrand("MFK")).toBe("maison-francis-kurkdjian");
    expect(slugifyBrand("D&G")).toBe("dolce-and-gabbana");
  });
});
