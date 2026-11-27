"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Funnel, X } from "@phosphor-icons/react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  BRAND_CATEGORY_LABELS,
  type Brand,
  type BrandCategory,
  type City,
  type Province,
  type Region,
} from "@/lib/types";
import { cn } from "@/lib/utils";

type DirectoryFiltersProps = {
  regions: Region[];
  provinces: Province[];
  cities: City[];
  brands: Brand[];
  /** Live number of matching listings; announced as "{n} listings". */
  count: number;
  className?: string;
};

const ALL = "all";

const TYPE_OPTIONS = [
  { value: "all", label: "All" },
  { value: "p1", label: "For sale" },
  { value: "p2", label: "For trade" },
] as const;

const STATUS_OPTIONS = [
  { value: "all", label: "Available & reserved" },
  { value: "available", label: "Available" },
  { value: "reserved", label: "Reserved" },
  { value: "sold", label: "Sold" },
] as const;

const SORT_OPTIONS = [
  { value: "newest", label: "Newest" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
  { value: "juice_desc", label: "Most juice left" },
] as const;

const CATEGORY_ORDER = Object.keys(BRAND_CATEGORY_LABELS) as BrandCategory[];

const FILTER_KEYS = [
  "region",
  "province",
  "city",
  "type",
  "category",
  "brand",
  "status",
] as const;

type Patch = Record<string, string | null>;

/** Sticky wrapper for the desktop rail layout. */
export function FilterRail({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("lg:sticky lg:top-20 lg:self-start", className)}>
      {children}
    </div>
  );
}

export function DirectoryFilters({
  regions,
  provinces,
  cities,
  brands,
  count,
  className,
}: DirectoryFiltersProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [, startTransition] = React.useTransition();
  const [sheetOpen, setSheetOpen] = React.useState(false);

  const params = searchParams.toString();
  const current = React.useMemo(() => {
    const p = new URLSearchParams(params);
    const categories = (p.get("category") ?? "")
      .split(",")
      .map((part) => part.trim())
      .filter((part): part is BrandCategory =>
        CATEGORY_ORDER.includes(part as BrandCategory),
      );
    return {
      region: p.get("region") ?? "",
      province: p.get("province") ?? "",
      city: p.get("city") ?? "",
      type: p.get("type") ?? "all",
      categories,
      brand: p.get("brand") ?? "",
      status: p.get("status") ?? "all",
      sort: p.get("sort") ?? "newest",
    };
  }, [params]);

  const update = React.useCallback(
    (patch: Patch) => {
      const next = new URLSearchParams(params);
      for (const [key, value] of Object.entries(patch)) {
        if (value === null || value === "" || value === ALL) {
          next.delete(key);
        } else {
          next.set(key, value);
        }
      }
      next.delete("page");
      const qs = next.toString();
      startTransition(() => {
        router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
      });
    },
    [params, pathname, router],
  );

  const activeCount = FILTER_KEYS.reduce((total, key) => {
    if (key === "category") {
      return current.categories.length > 0 ? total + 1 : total;
    }
    const value = current[key as Exclude<(typeof FILTER_KEYS)[number], "category">];
    return value && value !== "all" ? total + 1 : total;
  }, current.sort !== "newest" ? 1 : 0);

  const clearAll = () => {
    const patch: Patch = { sort: null };
    for (const key of FILTER_KEYS) patch[key] = null;
    update(patch);
  };

  const countLabel = `${count} ${count === 1 ? "listing" : "listings"}`;

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <div className="flex items-center justify-between gap-3">
        <p
          role="status"
          aria-atomic="true"
          className="text-sm font-medium text-foreground"
        >
          {countLabel}
        </p>

        {/* Mobile: filters live in a bottom sheet. */}
        <div className="lg:hidden">
          <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" className="gap-2">
                <Funnel className="size-4" aria-hidden />
                Filters
                {activeCount > 0 && (
                  <Badge variant="default" className="px-2" aria-label={`${activeCount} active`}>
                    {activeCount}
                  </Badge>
                )}
              </Button>
            </SheetTrigger>
            <SheetContent side="bottom" className="gap-5">
              <SheetHeader>
                <SheetTitle>Filters</SheetTitle>
                <SheetDescription>
                  Results update as you change filters.
                </SheetDescription>
              </SheetHeader>
              <FilterFields
                idPrefix="sheet"
                {...{ regions, provinces, cities, brands, current, update }}
              />
              <SheetFooter className="sm:flex-row sm:justify-between">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={clearAll}
                  disabled={activeCount === 0}
                >
                  Clear all
                </Button>
                <SheetClose asChild>
                  <Button type="button">Show {countLabel}</Button>
                </SheetClose>
              </SheetFooter>
            </SheetContent>
          </Sheet>
        </div>

        {activeCount > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={clearAll}
            className="hidden gap-1 lg:inline-flex"
          >
            <X className="size-4" aria-hidden />
            Clear all
          </Button>
        )}
      </div>

      {/* Desktop: always-visible rail. */}
      <div className="hidden lg:block">
        <FilterFields
          idPrefix="rail"
          {...{ regions, provinces, cities, brands, current, update }}
        />
      </div>
    </div>
  );
}

type FieldsProps = {
  idPrefix: string;
  regions: Region[];
  provinces: Province[];
  cities: City[];
  brands: Brand[];
  current: {
    region: string;
    province: string;
    city: string;
    type: string;
    categories: BrandCategory[];
    brand: string;
    status: string;
    sort: string;
  };
  update: (patch: Patch) => void;
};

function FilterFields({
  idPrefix,
  regions,
  provinces,
  cities,
  brands,
  current,
  update,
}: FieldsProps) {
  const region = regions.find((r) => r.code === current.region) ?? null;

  const regionCities = React.useMemo(
    () => (region ? cities.filter((c) => c.region_code === region.code) : []),
    [cities, region],
  );
  const regionProvinces = React.useMemo(
    () =>
      region
        ? provinces
            .filter((p) => p.region_code === region.code)
            .sort((a, b) => a.name.localeCompare(b.name))
        : [],
    [provinces, region],
  );

  // Skip the province step for NCR, or when the region's cities have no province.
  const showProvince =
    !!region &&
    !region.is_ncr &&
    regionProvinces.length > 0 &&
    regionCities.some((c) => c.province_code !== null);

  const cityOptions = React.useMemo(() => {
    if (!region) return [];
    let list: City[];
    if (!showProvince) {
      list = regionCities;
    } else if (current.province) {
      list = regionCities.filter((c) => c.province_code === current.province);
    } else {
      // Independent cities that sit directly under the region.
      list = regionCities.filter((c) => c.province_code === null);
    }
    return [...list].sort((a, b) => a.name.localeCompare(b.name));
  }, [region, regionCities, showProvince, current.province]);

  const selectedCategories = current.categories;
  const brandOptions = React.useMemo(
    () =>
      brands
        .filter(
          (b) =>
            selectedCategories.length === 0 ||
            selectedCategories.includes(b.category),
        )
        .sort((a, b) => a.name.localeCompare(b.name)),
    [brands, selectedCategories],
  );

  function toggleCategory(category: BrandCategory) {
    const next = selectedCategories.includes(category)
      ? selectedCategories.filter((c) => c !== category)
      : [...selectedCategories, category];
    const brandStillValid =
      !current.brand ||
      brands.some(
        (b) =>
          b.id === current.brand &&
          (next.length === 0 || next.includes(b.category)),
      );
    update({
      category: next.length > 0 ? next.join(",") : null,
      brand: brandStillValid ? current.brand || null : null,
    });
  }

  const cityDisabled =
    !region || (showProvince && !current.province && cityOptions.length === 0);
  const cityPlaceholder = !region
    ? "Choose a region first"
    : showProvince && !current.province
      ? cityOptions.length === 0
        ? "Choose a province first"
        : "Any independent city"
      : "All cities";

  return (
    <div className="flex flex-col gap-5">
      {/* Listing type */}
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-medium text-foreground">
          Listing type
        </legend>
        <div
          role="radiogroup"
          aria-label="Listing type"
          className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1"
        >
          {TYPE_OPTIONS.map((option) => {
            const checked = current.type === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={checked}
                onClick={() => update({ type: option.value })}
                className={cn(
                  "min-h-11 rounded-md px-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  checked
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* Location cascade */}
      <div className="grid gap-4">
        <div className="grid gap-1.5">
          <Label htmlFor={`${idPrefix}-region`}>Region</Label>
          <Select
            value={current.region || ALL}
            onValueChange={(value) =>
              update({
                region: value,
                province: null,
                city: null,
              })
            }
          >
            <SelectTrigger id={`${idPrefix}-region`}>
              <SelectValue placeholder="All regions" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All regions</SelectItem>
              {regions
                .slice()
                .sort((a, b) => a.sort_order - b.sort_order)
                .map((r) => (
                  <SelectItem key={r.code} value={r.code}>
                    {r.display_name || r.name}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </div>

        {showProvince && (
          <div className="grid gap-1.5">
            <Label htmlFor={`${idPrefix}-province`}>Province</Label>
            <Select
              value={current.province || ALL}
              onValueChange={(value) =>
                update({ province: value, city: null })
              }
            >
              <SelectTrigger id={`${idPrefix}-province`}>
                <SelectValue placeholder="All provinces" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All provinces</SelectItem>
                {regionProvinces.map((p) => (
                  <SelectItem key={p.code} value={p.code}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="grid gap-1.5">
          <Label htmlFor={`${idPrefix}-city`}>City / municipality</Label>
          <Select
            value={current.city || ALL}
            onValueChange={(value) => update({ city: value })}
            disabled={cityDisabled}
          >
            <SelectTrigger id={`${idPrefix}-city`}>
              <SelectValue placeholder={cityPlaceholder} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All cities</SelectItem>
              {cityOptions.map((c) => (
                <SelectItem key={c.code} value={c.code}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Brand category chips — multi-select, wrap on narrow screens */}
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-medium text-foreground">
          Brand category
        </legend>
        <div className="flex flex-wrap gap-2">
          <CategoryChip
            label="All"
            selected={selectedCategories.length === 0}
            onClick={() => update({ category: null, brand: null })}
          />
          {CATEGORY_ORDER.map((category) => (
            <CategoryChip
              key={category}
              label={BRAND_CATEGORY_LABELS[category]}
              selected={selectedCategories.includes(category)}
              onClick={() => toggleCategory(category)}
            />
          ))}
        </div>
      </fieldset>

      <div className="grid gap-1.5">
        <Label htmlFor={`${idPrefix}-brand`}>Brand</Label>
        <Select
          value={current.brand || ALL}
          onValueChange={(value) => update({ brand: value })}
        >
          <SelectTrigger id={`${idPrefix}-brand`}>
            <SelectValue placeholder="All brands" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All brands</SelectItem>
            {brandOptions.map((b) => (
              <SelectItem key={b.id} value={b.id}>
                {b.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor={`${idPrefix}-status`}>Status</Label>
        <Select
          value={current.status}
          onValueChange={(value) => update({ status: value })}
        >
          <SelectTrigger id={`${idPrefix}-status`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUS_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor={`${idPrefix}-sort`}>Sort by</Label>
        <Select
          value={current.sort}
          onValueChange={(value) => update({ sort: value === "newest" ? null : value })}
        >
          <SelectTrigger id={`${idPrefix}-sort`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SORT_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

function CategoryChip({
  label,
  selected,
  onClick,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        selected
          ? "border-accent bg-accent text-accent-foreground"
          : "border-border bg-card text-foreground hover:bg-muted",
      )}
    >
      {label}
    </button>
  );
}
