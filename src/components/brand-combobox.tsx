"use client";

import * as React from "react";
import * as PopoverPrimitive from "@radix-ui/react-popover";
import {
  CaretDown,
  Check,
  MagnifyingGlass,
  PlusCircle,
} from "@phosphor-icons/react";

import { displayBrandName, slugifyBrand } from "@/lib/slug";
import { BRAND_CATEGORY_LABELS, type Brand, type BrandCategory } from "@/lib/types";
import { cn } from "@/lib/utils";

export type BrandSelection =
  | { mode: "preset"; brandId: string; name: string; slug: string }
  | { mode: "custom"; name: string; slug: string };

type BrandComboboxProps = {
  brands: Brand[];
  value?: BrandSelection | null;
  onChange: (selection: BrandSelection) => void;
  id?: string;
  placeholder?: string;
  disabled?: boolean;
  "aria-invalid"?: boolean;
  className?: string;
};

type Option =
  | { kind: "brand"; key: string; brand: Brand }
  | { kind: "custom"; key: string; name: string; slug: string };

const CATEGORY_ORDER = Object.keys(BRAND_CATEGORY_LABELS) as BrandCategory[];

function normalize(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function BrandCombobox({
  brands,
  value,
  onChange,
  id,
  placeholder = "Select a brand",
  disabled,
  "aria-invalid": ariaInvalid,
  className,
}: BrandComboboxProps) {
  const reactId = React.useId();
  const listboxId = `${reactId}-listbox`;
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [activeIndex, setActiveIndex] = React.useState(0);
  const listRef = React.useRef<HTMLDivElement>(null);

  const trimmed = query.trim();
  const customSlug = slugifyBrand(trimmed);

  const { options, groups } = React.useMemo(() => {
    const q = normalize(trimmed);
    const qSlug = slugifyBrand(trimmed);
    const filtered = brands
      .filter(
        (b) =>
          !q ||
          normalize(b.name).includes(q) ||
          (qSlug && b.slug.includes(qSlug)),
      )
      .sort((a, b) => a.name.localeCompare(b.name));

    const grouped = CATEGORY_ORDER.map((category) => ({
      category,
      items: filtered.filter((b) => b.category === category),
    })).filter((g) => g.items.length > 0);

    const brandOptions: Option[] = grouped.flatMap((g) =>
      g.items.map((brand): Option => ({
        kind: "brand",
        key: `brand-${brand.id}`,
        brand,
      })),
    );

    // Offer a custom brand only when it does not exactly match an existing slug.
    const exact = qSlug ? brands.some((b) => b.slug === qSlug) : false;
    const all: Option[] = [...brandOptions];
    if (qSlug && !exact) {
      all.push({
        kind: "custom",
        key: "custom",
        name: displayBrandName(trimmed),
        slug: qSlug,
      });
    }
    return { options: all, groups: grouped };
  }, [brands, trimmed]);

  React.useEffect(() => {
    if (!open) return;
    const el = listRef.current?.querySelector<HTMLElement>(
      `[data-index="${activeIndex}"]`,
    );
    el?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, open]);

  function close() {
    setOpen(false);
    setQuery("");
  }

  function choose(option: Option) {
    if (option.kind === "brand") {
      onChange({
        mode: "preset",
        brandId: option.brand.id,
        name: option.brand.name,
        slug: option.brand.slug,
      });
    } else {
      onChange({ mode: "custom", name: option.name, slug: option.slug });
    }
    close();
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((i) => (options.length ? (i + 1) % options.length : 0));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((i) =>
        options.length ? (i - 1 + options.length) % options.length : 0,
      );
    } else if (event.key === "Enter") {
      event.preventDefault();
      const option = options[activeIndex];
      if (option) choose(option);
    }
  }

  const triggerLabel = value?.name?.trim() || null;
  const optionId = (index: number) => `${reactId}-option-${index}`;
  const brandIndex = new Map<string, number>();
  options.forEach((o, i) => {
    if (o.kind === "brand") brandIndex.set(o.brand.id, i);
  });
  const customIndex = options.findIndex((o) => o.kind === "custom");

  return (
    <PopoverPrimitive.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setActiveIndex(0);
        if (!next) setQuery("");
      }}
    >
      <PopoverPrimitive.Trigger asChild>
        <button
          type="button"
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-controls={open ? listboxId : undefined}
          aria-invalid={ariaInvalid}
          disabled={disabled}
          className={cn(
            "flex h-11 w-full items-center justify-between gap-2 rounded-lg border border-input bg-card px-3 py-2 text-left text-base text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-destructive sm:text-sm",
            className,
          )}
        >
          <span
            className={cn(
              "line-clamp-1 flex-1",
              !triggerLabel && "text-muted-foreground",
            )}
          >
            {triggerLabel ?? placeholder}
          </span>
          {value?.mode === "custom" && (
            <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
              Custom
            </span>
          )}
          <CaretDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        </button>
      </PopoverPrimitive.Trigger>

      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="start"
          sideOffset={6}
          collisionPadding={12}
          onOpenAutoFocus={(event) => {
            // Focus the search input rather than the content wrapper.
            event.preventDefault();
            (event.currentTarget as HTMLElement)
              .querySelector<HTMLInputElement>("input")
              ?.focus();
          }}
          className="z-50 flex max-h-[min(24rem,var(--radix-popover-content-available-height))] w-[var(--radix-popover-trigger-width)] min-w-64 flex-col overflow-hidden rounded-lg border border-border bg-popover text-popover-foreground shadow-lg data-[state=open]:animate-fade-in data-[state=closed]:animate-fade-out"
        >
          <div className="flex items-center gap-2 border-b border-border px-3">
            <MagnifyingGlass className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <input
              type="text"
              role="combobox"
              aria-label="Search brands"
              aria-expanded
              aria-controls={listboxId}
              aria-autocomplete="list"
              aria-activedescendant={
                options.length ? optionId(activeIndex) : undefined
              }
              autoComplete="off"
              spellCheck={false}
              placeholder="Search or type a brand"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={handleKeyDown}
              className="h-11 w-full bg-transparent text-base outline-none placeholder:text-muted-foreground sm:text-sm"
            />
          </div>

          <div
            ref={listRef}
            id={listboxId}
            role="listbox"
            aria-label="Brands"
            className="flex-1 overflow-y-auto p-1"
          >
            {groups.map((group) => (
              <div key={group.category} role="group" aria-label={BRAND_CATEGORY_LABELS[group.category]}>
                <p
                  aria-hidden
                  className="px-2 pb-1 pt-2 text-xs font-medium uppercase tracking-wide text-muted-foreground"
                >
                  {BRAND_CATEGORY_LABELS[group.category]}
                </p>
                {group.items.map((brand) => {
                  const index = brandIndex.get(brand.id) ?? 0;
                  const selected =
                    value?.mode === "preset" && value.brandId === brand.id;
                  return (
                    <div
                      key={brand.id}
                      id={optionId(index)}
                      role="option"
                      aria-selected={selected}
                      data-index={index}
                      onMouseMove={() => setActiveIndex(index)}
                      onClick={() => choose(options[index])}
                      className={cn(
                        "flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-2 text-sm",
                        index === activeIndex && "bg-muted",
                      )}
                    >
                      <span className="truncate">{brand.name}</span>
                      {selected && (
                        <Check className="size-4 shrink-0 text-primary" weight="bold" aria-hidden />
                      )}
                    </div>
                  );
                })}
              </div>
            ))}

            {options.length === 0 && (
              <p className="px-3 py-4 text-sm text-muted-foreground">
                No matching brands. Type a name to use a custom brand.
              </p>
            )}

            {customSlug && customIndex >= 0 && (
              <div role="presentation" className="mt-1 border-t border-border pt-1">
                {(() => {
                  const index = customIndex;
                  const option = options[index];
                  if (!option || option.kind !== "custom") return null;
                  return (
                    <div
                      id={optionId(index)}
                      role="option"
                      aria-selected={false}
                      data-index={index}
                      onMouseMove={() => setActiveIndex(index)}
                      onClick={() => choose(option)}
                      className={cn(
                        "flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-sm font-medium text-primary",
                        index === activeIndex && "bg-primary/10",
                      )}
                    >
                      <PlusCircle className="size-4 shrink-0" weight="bold" aria-hidden />
                      <span className="truncate">
                        Use custom brand &ldquo;{option.name}&rdquo;
                      </span>
                    </div>
                  );
                })()}
              </div>
            )}

            {!trimmed && (
              <p className="border-t border-border px-3 py-2.5 text-xs text-muted-foreground">
                Not listed? Type the brand name to use a custom brand.
              </p>
            )}
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
