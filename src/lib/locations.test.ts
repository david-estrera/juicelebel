import { describe, expect, it } from "vitest";
import type { City, Region } from "@/lib/types";

function provinceRequired(region: Region, city: City) {
  if (region.is_ncr) return false;
  return city.province_code != null;
}

describe("NCR province skip", () => {
  it("skips province for Metro Manila cities including Pateros", () => {
    const ncr: Region = {
      code: "130000000",
      name: "NCR",
      display_name: "Metro Manila",
      is_ncr: true,
      sort_order: 13,
    };
    const pateros: City = {
      code: "137606000",
      region_code: "130000000",
      province_code: null,
      name: "Pateros",
      is_city: false,
      is_municipality: true,
    };
    expect(provinceRequired(ncr, pateros)).toBe(false);
  });

  it("requires province for ordinary provincial cities", () => {
    const region: Region = {
      code: "040000000",
      name: "CALABARZON",
      display_name: "CALABARZON",
      is_ncr: false,
      sort_order: 4,
    };
    const city: City = {
      code: "043404000",
      region_code: "040000000",
      province_code: "043400000",
      name: "City of Calamba",
      is_city: true,
      is_municipality: false,
    };
    expect(provinceRequired(region, city)).toBe(true);
  });
});
