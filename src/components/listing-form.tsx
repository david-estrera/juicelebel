"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  CaretDown,
  CaretUp,
  ImageSquare,
  Spinner,
  Star,
  Trash,
  Warning,
} from "@phosphor-icons/react";

import { BrandCombobox, type BrandSelection } from "@/components/brand-combobox";
import {
  JuiceEstimator,
  type JuiceEstimatorValue,
} from "@/components/juice-estimator";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  compressListingPhoto,
  normalizeImageMime,
} from "@/lib/compress-image";
import { computeJuicePercentage, validateJuiceLines } from "@/lib/juice";
import { photoPublicUrl } from "@/lib/listings";
import { normalizeMessenger } from "@/lib/messenger";
import { slugifyBrand } from "@/lib/slug";
import { createClient } from "@/lib/supabase/client";
import {
  BRAND_CATEGORY_LABELS,
  CONCENTRATIONS,
  PRESENTATION_LABELS,
  STATUS_LABELS,
  type Brand,
  type BrandCategory,
  type City,
  type Listing,
  type ListingPhoto,
  type ListingStatus,
  type ListingType,
  type PresentationStatus,
  type Province,
  type Region,
} from "@/lib/types";
import { cn } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/* Constants & types                                                          */
/* -------------------------------------------------------------------------- */

const BUCKET = "listing-photos";
const MAX_PHOTOS = 6;
/** Reject huge phone dumps before we try to decode them. */
const MAX_SOURCE_BYTES = 25 * 1024 * 1024;
/** Hard ceiling after compression (matches Storage bucket limit). */
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const UPLOAD_RETRIES = 3;
const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const DEFAULT_LINES = { fullY: 0.15, bottomY: 0.85, currentY: 0.45 };
/** Province select value for cities that sit directly under a region. */
const NO_PROVINCE = "__none__";

const FIELD_ORDER = [
  "price_php",
  "trade_preferences",
  "trade_value_notes",
  "brand",
  "brand_category",
  "fragrance_name",
  "concentration",
  "volume_ml",
  "presentation",
  "batch_code",
  "condition_notes",
  "status",
  "region",
  "province",
  "city",
  "meetup_area",
  "messenger_url",
  "photos",
] as const;

type FieldKey = (typeof FIELD_ORDER)[number];
type FieldErrors = Partial<Record<FieldKey, string>>;

const FIELD_LABELS: Record<FieldKey, string> = {
  price_php: "Price",
  trade_preferences: "Trade preferences",
  trade_value_notes: "Value notes",
  brand: "Brand",
  brand_category: "Brand category",
  fragrance_name: "Fragrance name",
  concentration: "Concentration",
  volume_ml: "Volume",
  presentation: "Presentation",
  batch_code: "Batch code",
  condition_notes: "Condition notes",
  status: "Status",
  region: "Region",
  province: "Province",
  city: "City",
  meetup_area: "Meetup area",
  messenger_url: "Messenger link",
  photos: "Photos",
};

type PhotoItem = {
  /** Stable React key. */
  key: string;
  /** listing_photos.id when the photo is already saved. */
  id: string | null;
  storagePath: string | null;
  file: File | null;
  previewUrl: string;
  fullY: number;
  bottomY: number;
  currentY: number;
  /** Always derived from Full/Current/Bottom lines when marked. */
  juicePercentage: number;
  /** Kept for DB column; always false — JL% is never typed in. */
  manuallyTuned: false;
  /** False until the seller marks juice on this photo. */
  hasJuiceMark: boolean;
};

export type ListingFormProps = {
  mode: "create" | "edit";
  userId: string;
  brands: Brand[];
  regions: Region[];
  provinces: Province[];
  cities: City[];
  /** Required in edit mode. Include `listing_photos`. */
  initialListing?: Listing;
};

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function regionShowsProvince(
  region: Region | null | undefined,
  provinces: Province[],
  cities: City[],
): boolean {
  if (!region || region.is_ncr) return false;
  return (
    provinces.some((p) => p.region_code === region.code) &&
    cities.some((c) => c.region_code === region.code && c.province_code !== null)
  );
}

function photoFromRow(row: ListingPhoto): PhotoItem {
  return {
    key: `existing-${row.id}`,
    id: row.id,
    storagePath: row.storage_path,
    file: null,
    previewUrl: photoPublicUrl(row.storage_path),
    fullY: Number(row.full_y),
    bottomY: Number(row.bottom_y),
    currentY: Number(row.current_y),
    juicePercentage: computeJuicePercentage({
      fullY: Number(row.full_y),
      bottomY: Number(row.bottom_y),
      currentY: Number(row.current_y),
    }),
    manuallyTuned: false,
    hasJuiceMark: Boolean(row.has_juice_mark),
  };
}

function initialPhotos(listing?: Listing): PhotoItem[] {
  const rows = [...(listing?.listing_photos ?? [])].sort((a, b) => {
    if (a.is_primary !== b.is_primary) return a.is_primary ? -1 : 1;
    return a.sort_order - b.sort_order;
  });
  return rows.map(photoFromRow);
}

const round5 = (n: number) => Math.round(n * 100000) / 100000;

function describedBy(...ids: Array<string | false | undefined>) {
  const value = ids.filter(Boolean).join(" ");
  return value || undefined;
}

function errorMessage(error: unknown): string {
  if (error && typeof error === "object" && "message" in error) {
    const message = String((error as { message: unknown }).message);
    if (/failed to fetch|networkerror|load failed|network request failed/i.test(message)) {
      return "Network interrupted while saving (common on mobile data). Check your connection and try again — photos are compressed automatically now.";
    }
    if (message) return message;
  }
  if (error instanceof TypeError) {
    return "Network interrupted while saving. Check your connection and try again.";
  }
  return "Something went wrong. Please try again.";
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/* -------------------------------------------------------------------------- */
/* Small presentational helpers                                               */
/* -------------------------------------------------------------------------- */

function Field({
  id,
  label,
  required,
  hint,
  error,
  children,
  className,
}: {
  id: string;
  label: string;
  required?: boolean;
  hint?: React.ReactNode;
  error?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("grid gap-1.5", className)}>
      <Label htmlFor={id}>
        {label}
        {required ? (
          <span aria-hidden className="text-destructive">
            {" "}
            *
          </span>
        ) : (
          <span className="font-normal text-muted-foreground"> (optional)</span>
        )}
      </Label>
      {children}
      {hint ? (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5">
      <h2 className="font-display text-lg tracking-tight">{title}</h2>
      {description ? (
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      ) : null}
      <div className="mt-4 grid gap-4">{children}</div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Component                                                                  */
/* -------------------------------------------------------------------------- */

export function ListingForm({
  mode,
  userId,
  brands,
  regions,
  provinces,
  cities,
  initialListing,
}: ListingFormProps) {
  const router = useRouter();
  const uid = React.useId();
  const fid = (key: FieldKey) => `${uid}-${key}`;

  /* ---- state ---- */

  const [listingType, setListingType] = React.useState<ListingType>(
    initialListing?.listing_type ?? "p1",
  );
  const [priceText, setPriceText] = React.useState(
    initialListing?.price_php != null ? String(initialListing.price_php) : "",
  );
  const [tradePrefs, setTradePrefs] = React.useState(
    initialListing?.trade_preferences ?? "",
  );
  const [tradeNotes, setTradeNotes] = React.useState(
    initialListing?.trade_value_notes ?? "",
  );

  const [brand, setBrand] = React.useState<BrandSelection | null>(() => {
    if (!initialListing) return null;
    const found =
      brands.find((b) => b.id === initialListing.brand_id) ??
      initialListing.brands ??
      null;
    return found
      ? { mode: "preset", brandId: found.id, name: found.name, slug: found.slug }
      : null;
  });
  const [customCategory, setCustomCategory] =
    React.useState<BrandCategory>("designer_niche");

  const [fragranceName, setFragranceName] = React.useState(
    initialListing?.fragrance_name ?? "",
  );
  const [concentration, setConcentration] = React.useState(
    initialListing?.concentration ?? "",
  );
  const [volumeText, setVolumeText] = React.useState(
    initialListing ? String(Number(initialListing.volume_ml)) : "",
  );
  const [presentation, setPresentation] = React.useState<PresentationStatus>(
    initialListing?.presentation ?? "full_presentation",
  );
  const [batchCode, setBatchCode] = React.useState(
    initialListing?.batch_code ?? "",
  );
  const [conditionNotes, setConditionNotes] = React.useState(
    initialListing?.condition_notes ?? "",
  );
  const [status, setStatus] = React.useState<ListingStatus>(
    initialListing?.status ?? "available",
  );

  const [regionCode, setRegionCode] = React.useState(
    initialListing?.region_code ?? "",
  );
  const [provinceSel, setProvinceSel] = React.useState<string>(() => {
    if (!initialListing) return "";
    const region = regions.find((r) => r.code === initialListing.region_code);
    if (!regionShowsProvince(region, provinces, cities)) return "";
    return initialListing.province_code ?? NO_PROVINCE;
  });
  const [cityCode, setCityCode] = React.useState(initialListing?.city_code ?? "");
  const [meetupArea, setMeetupArea] = React.useState(
    initialListing?.meetup_area ?? "",
  );
  const [messengerText, setMessengerText] = React.useState(
    initialListing?.messenger_url ?? "",
  );

  const [photos, setPhotos] = React.useState<PhotoItem[]>(() =>
    initialPhotos(initialListing),
  );
  const [openPhotoKey, setOpenPhotoKey] = React.useState<string | null>(
    () => initialPhotos(initialListing)[0]?.key ?? null,
  );
  const [photoNotices, setPhotoNotices] = React.useState<string[]>([]);

  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [submitStatus, setSubmitStatus] = React.useState<string | null>(null);
  const [preparingPhotos, setPreparingPhotos] = React.useState(false);
  const [focusTick, setFocusTick] = React.useState(0);

  const summaryRef = React.useRef<HTMLDivElement>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  /* ---- derived location data ---- */

  const region = React.useMemo(
    () => regions.find((r) => r.code === regionCode) ?? null,
    [regions, regionCode],
  );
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
  const showProvince = regionShowsProvince(region, provinces, cities);
  const hasIndependentCities = regionCities.some((c) => c.province_code === null);

  const cityOptions = React.useMemo(() => {
    if (!region) return [];
    let list: City[];
    if (!showProvince) list = regionCities;
    else if (provinceSel === NO_PROVINCE)
      list = regionCities.filter((c) => c.province_code === null);
    else if (provinceSel)
      list = regionCities.filter((c) => c.province_code === provinceSel);
    else list = [];
    return [...list].sort((a, b) => a.name.localeCompare(b.name));
  }, [region, regionCities, showProvince, provinceSel]);

  const concentrationOptions = React.useMemo<string[]>(() => {
    const base: string[] = [...CONCENTRATIONS];
    if (concentration && !base.includes(concentration)) base.push(concentration);
    return base;
  }, [concentration]);

  const sortedRegions = React.useMemo(
    () => [...regions].sort((a, b) => a.sort_order - b.sort_order),
    [regions],
  );

  /* ---- effects ---- */

  React.useEffect(() => {
    if (focusTick > 0) summaryRef.current?.focus();
  }, [focusTick]);

  // Revoke blob previews when leaving the form.
  const photosRef = React.useRef(photos);
  React.useEffect(() => {
    photosRef.current = photos;
  }, [photos]);
  React.useEffect(() => {
    return () => {
      for (const p of photosRef.current) {
        if (p.file) URL.revokeObjectURL(p.previewUrl);
      }
    };
  }, []);

  /* ---- handlers ---- */

  function clearError(key: FieldKey) {
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function focusField(id: string) {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    el.focus({ preventScroll: true });
  }

  function handleRegionChange(code: string) {
    setRegionCode(code);
    setProvinceSel("");
    setCityCode("");
    clearError("region");
    clearError("province");
    clearError("city");
  }

  function handleProvinceChange(value: string) {
    setProvinceSel(value);
    setCityCode("");
    clearError("province");
    clearError("city");
  }

  async function handleFilesSelected(
    event: React.ChangeEvent<HTMLInputElement>,
  ) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;

    setPreparingPhotos(true);
    const notices: string[] = [];
    const accepted: PhotoItem[] = [];
    const room = MAX_PHOTOS - photos.length;

    try {
      for (const file of files) {
        if (accepted.length >= room) {
          notices.push(
            `${file.name}: skipped. You can add up to ${MAX_PHOTOS} photos.`,
          );
          continue;
        }

        const mime = normalizeImageMime(file.type, file.name);
        if (!mime) {
          notices.push(
            `${file.name}: use JPEG, PNG or WebP (iPhone: choose “Most Compatible” or convert HEIC).`,
          );
          continue;
        }
        if (file.size > MAX_SOURCE_BYTES) {
          notices.push(`${file.name}: photo is too large (max 25 MB before resize).`);
          continue;
        }

        try {
          const compressed = await compressListingPhoto(
            new File([file], file.name, {
              type: mime,
              lastModified: file.lastModified,
            }),
          );
          if (compressed.size > MAX_UPLOAD_BYTES) {
            notices.push(
              `${file.name}: still too large after resize. Try a clearer, smaller photo.`,
            );
            continue;
          }
          const lines = { ...DEFAULT_LINES };
          accepted.push({
            key: `new-${crypto.randomUUID()}`,
            id: null,
            storagePath: null,
            file: compressed,
            previewUrl: URL.createObjectURL(compressed),
            ...lines,
            juicePercentage: computeJuicePercentage(lines),
            manuallyTuned: false,
            hasJuiceMark: false,
          });
        } catch (err) {
          notices.push(
            `${file.name}: ${errorMessage(err) || "could not prepare this photo."}`,
          );
        }
      }

      setPhotoNotices(notices);
      if (accepted.length > 0) {
        setPhotos((prev) => [...prev, ...accepted]);
        setOpenPhotoKey(accepted[0].key);
        clearError("photos");
      }
    } finally {
      setPreparingPhotos(false);
    }
  }

  function updatePhoto(key: string, value: JuiceEstimatorValue) {
    // Only one juice mark per listing — marking this photo clears any other mark.
    const lines = { ...DEFAULT_LINES };
    setPhotos((prev) =>
      prev.map((p) => {
        if (p.key === key) {
          return {
            ...p,
            fullY: value.fullY,
            bottomY: value.bottomY,
            currentY: value.currentY,
            juicePercentage: computeJuicePercentage({
              fullY: value.fullY,
              bottomY: value.bottomY,
              currentY: value.currentY,
            }),
            manuallyTuned: false,
            hasJuiceMark: true,
          };
        }
        if (!p.hasJuiceMark) return p;
        return {
          ...p,
          ...lines,
          juicePercentage: computeJuicePercentage(lines),
          manuallyTuned: false,
          hasJuiceMark: false,
        };
      }),
    );
    clearError("photos");
  }

  function clearJuiceMark(key: string) {
    const lines = { ...DEFAULT_LINES };
    setPhotos((prev) =>
      prev.map((p) =>
        p.key === key
          ? {
              ...p,
              ...lines,
              juicePercentage: computeJuicePercentage(lines),
              manuallyTuned: false,
              hasJuiceMark: false,
            }
          : p,
      ),
    );
    setOpenPhotoKey((current) => (current === key ? null : current));
    clearError("photos");
  }

  function removePhoto(key: string) {
    const target = photos.find((p) => p.key === key);
    if (target?.file) URL.revokeObjectURL(target.previewUrl);
    setPhotos((prev) => prev.filter((p) => p.key !== key));
    setOpenPhotoKey((current) => (current === key ? null : current));
    setPhotoNotices([]);
  }

  function movePhoto(key: string, direction: -1 | 1) {
    setPhotos((prev) => {
      const index = prev.findIndex((p) => p.key === key);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function makePrimary(key: string) {
    setPhotos((prev) => {
      const index = prev.findIndex((p) => p.key === key);
      if (index <= 0) return prev;
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.unshift(item);
      return next;
    });
  }

  /* ---- validation ---- */

  function validate(): { errors: FieldErrors; openPhoto?: string } {
    const e: FieldErrors = {};
    let openPhoto: string | undefined;

    if (listingType === "p1") {
      const price = priceText.trim();
      if (!price) e.price_php = "Enter a price in PHP.";
      else if (!/^\d+$/.test(price))
        e.price_php = "Use whole pesos only, with no symbols or decimals.";
      else if (Number(price) < 1) e.price_php = "Price must be at least ₱1.";
      else if (Number(price) > 10_000_000)
        e.price_php = "Price must be ₱10,000,000 or less.";
    } else {
      const prefs = tradePrefs.trim();
      if (!prefs) e.trade_preferences = "Tell buyers what you would trade for.";
      else if (prefs.length > 1000)
        e.trade_preferences = "Keep trade preferences under 1,000 characters.";
      if (tradeNotes.trim().length > 500)
        e.trade_value_notes = "Keep value notes under 500 characters.";
    }

    if (!brand) e.brand = "Choose a brand or type a custom one.";
    else if (brand.mode === "custom") {
      if (brand.name.trim().length > 80)
        e.brand = "Brand name must be 80 characters or fewer.";
      else if (!slugifyBrand(brand.name)) e.brand = "Enter a valid brand name.";
    }

    const fragrance = fragranceName.trim();
    if (!fragrance) e.fragrance_name = "Enter the fragrance name.";
    else if (fragrance.length > 120)
      e.fragrance_name = "Fragrance name must be 120 characters or fewer.";

    if (!concentration) e.concentration = "Choose a concentration.";
    else if (!concentrationOptions.includes(concentration))
      e.concentration = "Choose a concentration from the list.";

    const volume = volumeText.trim();
    if (!volume) e.volume_ml = "Enter the bottle size in ml.";
    else if (!/^\d+(\.\d{1,2})?$/.test(volume))
      e.volume_ml = "Use a number with at most 2 decimal places, e.g. 100 or 2.5.";
    else if (Number(volume) <= 0) e.volume_ml = "Volume must be more than 0 ml.";
    else if (Number(volume) > 5000) e.volume_ml = "Volume must be 5,000 ml or less.";

    if (!(presentation in PRESENTATION_LABELS))
      e.presentation = "Choose a presentation.";

    if (batchCode.trim().length > 40)
      e.batch_code = "Batch code must be 40 characters or fewer.";
    if (conditionNotes.trim().length > 1000)
      e.condition_notes = "Keep condition notes under 1,000 characters.";
    if (!(status in STATUS_LABELS)) e.status = "Choose a status.";

    if (!region) e.region = "Choose a region.";
    else {
      if (showProvince && !provinceSel) e.province = "Choose a province.";
      else if (!cityCode) e.city = "Choose a city or municipality.";
      else if (!cityOptions.some((c) => c.code === cityCode))
        e.city = "Choose a city or municipality from the list.";
    }

    if (meetupArea.trim().length > 120)
      e.meetup_area = "Meetup area must be 120 characters or fewer.";

    if (messengerText.trim()) {
      const result = normalizeMessenger(messengerText);
      if (!result.ok) e.messenger_url = result.error;
    }

    if (photos.length === 0) {
      e.photos = "Add at least one photo of the bottle.";
    } else if (photos.length > MAX_PHOTOS) {
      e.photos = `Use at most ${MAX_PHOTOS} photos.`;
    } else {
      const marked = photos.filter((p) => p.hasJuiceMark);
      if (marked.length > 1) {
        e.photos = "Only one photo can have a juice level mark.";
        openPhoto = marked[0]?.key ?? null;
      } else if (marked.length === 1) {
        const p = marked[0];
        const i = photos.findIndex((photo) => photo.key === p.key);
        const lineError = validateJuiceLines({
          fullY: p.fullY,
          bottomY: p.bottomY,
          currentY: p.currentY,
        });
        if (lineError) {
          e.photos = `Photo ${i + 1}: ${lineError}`;
          openPhoto = p.key;
        } else if (
          !Number.isFinite(p.juicePercentage) ||
          p.juicePercentage < 0 ||
          p.juicePercentage > 100
        ) {
          e.photos = `Photo ${i + 1}: juice left must be between 0 and 100%.`;
          openPhoto = p.key;
        }
      }
    }

    return { errors: e, openPhoto };
  }

  /* ---- submit ---- */

  async function removeFromStorage(
    supabase: ReturnType<typeof createClient>,
    paths: string[],
  ) {
    if (paths.length === 0) return;
    try {
      await supabase.storage.from(BUCKET).remove(paths);
    } catch {
      // Best effort cleanup only.
    }
  }

  async function uploadWithRetry(
    supabase: ReturnType<typeof createClient>,
    path: string,
    file: File,
  ) {
    let lastError: unknown = null;
    for (let attempt = 1; attempt <= UPLOAD_RETRIES; attempt += 1) {
      const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
        contentType: file.type || "image/jpeg",
        cacheControl: "31536000",
        upsert: false,
      });
      if (!error) return;
      lastError = error;
      const msg = error.message ?? "";
      // Do not retry permanent client errors (e.g. mime / size policy).
      if (/mime|too large|payload|row-level|policy|jwt|auth/i.test(msg)) {
        throw error;
      }
      if (attempt < UPLOAD_RETRIES) {
        await sleep(400 * attempt);
      }
    }
    throw lastError ?? new Error("Photo upload failed.");
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || preparingPhotos) return;

    const result = validate();
    setErrors(result.errors);
    if (Object.keys(result.errors).length > 0) {
      setSubmitError(null);
      if (result.openPhoto) setOpenPhotoKey(result.openPhoto);
      setFocusTick((n) => n + 1);
      return;
    }
    if (!brand || !region) return; // narrowed by validate()

    setSubmitting(true);
    setSubmitError(null);
    setSubmitStatus("Checking your session…");

    const supabase = createClient();
    const listingId =
      mode === "edit" && initialListing ? initialListing.id : crypto.randomUUID();
    const uploadedPaths: string[] = [];
    let createdListing = false;

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (!session) {
        throw new Error("Your session expired. Sign in again, then retry.");
      }
      // Refresh so uploads do not fail mid-way on a nearly-expired token.
      await supabase.auth.refreshSession();

      /* 1. Brand */
      setSubmitStatus("Saving listing…");
      let brandId: string;
      if (brand.mode === "preset") {
        brandId = brand.brandId;
      } else {
        const slug = slugifyBrand(brand.name);
        const existing = brands.find((b) => b.slug === slug);
        if (existing) {
          brandId = existing.id;
        } else {
          const { data, error } = await supabase
            .from("brands")
            .insert({
              name: brand.name.trim(),
              slug,
              category: customCategory,
              is_preset: false,
              created_by: userId,
            })
            .select("id")
            .single();
          if (error) {
            // Someone may have just created the same brand: reuse it.
            if (error.code === "23505") {
              const { data: dupe, error: dupeError } = await supabase
                .from("brands")
                .select("id")
                .eq("slug", slug)
                .single();
              if (dupeError || !dupe) throw dupeError ?? error;
              brandId = dupe.id;
            } else {
              throw error;
            }
          } else {
            brandId = data.id;
          }
        }
      }

      /* 2. Listing row */
      const city = cityOptions.find((c) => c.code === cityCode)!;
      const messenger = messengerText.trim()
        ? normalizeMessenger(messengerText)
        : null;
      const payload = {
        listing_type: listingType,
        price_php: listingType === "p1" ? Number(priceText.trim()) : null,
        trade_preferences: listingType === "p2" ? tradePrefs.trim() : null,
        trade_value_notes:
          listingType === "p2" ? tradeNotes.trim() || null : null,
        brand_id: brandId,
        fragrance_name: fragranceName.trim(),
        concentration,
        volume_ml: Number(volumeText.trim()),
        presentation,
        batch_code: batchCode.trim() || null,
        condition_notes: conditionNotes.trim() || null,
        status,
        region_code: region.code,
        province_code: city.province_code,
        city_code: city.code,
        meetup_area: meetupArea.trim() || null,
        messenger_url: messenger && messenger.ok ? messenger.url : null,
      };

      if (mode === "create") {
        const { error } = await supabase
          .from("listings")
          .insert({ id: listingId, seller_id: userId, ...payload });
        if (error) throw error;
        createdListing = true;
      } else {
        const { error } = await supabase
          .from("listings")
          .update(payload)
          .eq("id", listingId)
          .eq("seller_id", userId);
        if (error) throw error;
      }

      /* 3. Upload new photo files (retry on flaky mobile networks) */
      const storagePaths = new Map<string, string>();
      const toUpload = photos.filter((p) => p.file);
      let uploadedCount = 0;
      for (const p of photos) {
        if (!p.file) continue;
        uploadedCount += 1;
        setSubmitStatus(
          `Uploading photo ${uploadedCount} of ${toUpload.length}…`,
        );
        const mime =
          normalizeImageMime(p.file.type, p.file.name) ?? "image/jpeg";
        const ext = MIME_TO_EXT[mime] ?? "jpg";
        const path = `${userId}/${listingId}/${crypto.randomUUID()}.${ext}`;
        await uploadWithRetry(supabase, path, p.file);
        uploadedPaths.push(path);
        storagePaths.set(p.key, path);
      }

      setSubmitStatus("Finishing…");

      /* 4. Photo rows */
      const rowFor = (p: PhotoItem, index: number) => ({
        sort_order: index,
        is_primary: index === 0,
        full_y: round5(p.fullY),
        bottom_y: round5(p.bottomY),
        current_y: round5(p.currentY),
        juice_percentage: p.hasJuiceMark
          ? Math.round(
              computeJuicePercentage({
                fullY: p.fullY,
                bottomY: p.bottomY,
                currentY: p.currentY,
              }) * 100,
            ) / 100
          : Math.round(p.juicePercentage * 100) / 100,
        juice_manually_tuned: false,
        has_juice_mark: p.hasJuiceMark,
      });

      if (mode === "edit") {
        // Clear marks first so we can move the single juice mark without a unique conflict.
        const { error: clearMarkError } = await supabase
          .from("listing_photos")
          .update({ has_juice_mark: false })
          .eq("listing_id", listingId);
        if (clearMarkError) throw clearMarkError;

        // Delete photos that were removed.
        const keptIds = new Set(photos.map((p) => p.id).filter(Boolean));
        const removed = (initialListing?.listing_photos ?? []).filter(
          (row) => !keptIds.has(row.id),
        );
        if (removed.length > 0) {
          const { error } = await supabase
            .from("listing_photos")
            .delete()
            .in(
              "id",
              removed.map((r) => r.id),
            );
          if (error) throw error;
          await removeFromStorage(
            supabase,
            removed.map((r) => r.storage_path),
          );
        }

        // Update kept photos (unmarked first, then the marked one; primary last).
        const kept = photos
          .map((p, index) => ({ p, index }))
          .filter(({ p }) => p.id !== null)
          .sort((a, b) => {
            if (a.p.hasJuiceMark !== b.p.hasJuiceMark) {
              return a.p.hasJuiceMark ? 1 : -1;
            }
            return b.index - a.index;
          });
        for (const { p, index } of kept) {
          const { error } = await supabase
            .from("listing_photos")
            .update(rowFor(p, index))
            .eq("id", p.id!)
            .eq("listing_id", listingId);
          if (error) throw error;
        }
      }

      const newRows = photos
        .map((p, index) => ({ p, index }))
        .filter(({ p }) => p.id === null)
        .sort((a, b) => Number(a.p.hasJuiceMark) - Number(b.p.hasJuiceMark))
        .map(({ p, index }) => ({
          listing_id: listingId,
          storage_path: storagePaths.get(p.key)!,
          ...rowFor(p, index),
        }));
      if (newRows.length > 0) {
        const { error } = await supabase.from("listing_photos").insert(newRows);
        if (error) throw error;
      }

      // Listing juice follows the single marked photo's lines (never a typed %).
      const markedPhoto = photos.find((p) => p.hasJuiceMark);
      const markedJuice = markedPhoto
        ? Math.round(
            computeJuicePercentage({
              fullY: markedPhoto.fullY,
              bottomY: markedPhoto.bottomY,
              currentY: markedPhoto.currentY,
            }) * 100,
          ) / 100
        : null;
      const { error: juiceError } = await supabase
        .from("listings")
        .update({ juice_percentage: markedJuice })
        .eq("id", listingId);
      if (juiceError) throw juiceError;

      router.push(`/listings/${listingId}`);
      router.refresh();
    } catch (error) {
      // Roll back what we created so a retry starts clean.
      if (createdListing) {
        await supabase.from("listings").delete().eq("id", listingId);
      }
      await removeFromStorage(supabase, uploadedPaths);
      setSubmitError(errorMessage(error));
      setSubmitStatus(null);
      setSubmitting(false);
      setFocusTick((n) => n + 1);
    }
  }

  /* ---- render ---- */

  const summaryItems = FIELD_ORDER.filter((key) => errors[key]);
  const showSummary = summaryItems.length > 0 || submitError !== null;
  const isP1 = listingType === "p1";
  const cityDisabled = !region || (showProvince && !provinceSel);
  const cityPlaceholder = !region
    ? "Choose a region first"
    : showProvince && !provinceSel
      ? "Choose a province first"
      : "Select city / municipality";

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="mx-auto grid max-w-2xl gap-5 px-4 py-6 pb-24"
      aria-busy={submitting}
    >
      <div>
        <h1 className="font-display text-2xl tracking-tight sm:text-3xl">
          {mode === "create" ? "List a bottle" : "Edit listing"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Fields marked <span className="text-destructive">*</span> are required.
        </p>
      </div>

      {showSummary && (
        <div
          ref={summaryRef}
          role="alert"
          tabIndex={-1}
          className="scroll-mt-20 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive outline-none focus-visible:ring-2 focus-visible:ring-destructive"
        >
          <p className="flex items-center gap-2 font-medium">
            <Warning className="size-5 shrink-0" weight="bold" aria-hidden />
            {submitError
              ? "We could not save your listing."
              : `Please fix ${summaryItems.length} ${summaryItems.length === 1 ? "problem" : "problems"} before saving.`}
          </p>
          {submitError && <p className="mt-2">{submitError}</p>}
          {summaryItems.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {summaryItems.map((key) => (
                <li key={key}>
                  <a
                    href={`#${fid(key)}`}
                    className="underline underline-offset-2"
                    onClick={(event) => {
                      event.preventDefault();
                      focusField(fid(key));
                    }}
                  >
                    {FIELD_LABELS[key]}
                  </a>
                  : {errors[key]}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Listing type & price / trade */}
      <Section title="Sale or trade">
        <fieldset className="grid gap-1.5">
          <legend className="mb-1.5 text-sm font-medium">Listing type</legend>
          <div
            role="radiogroup"
            aria-label="Listing type"
            className="grid grid-cols-2 gap-2"
          >
            {(
              [
                ["p1", "P1 · For sale", "Sell for a set price in PHP"],
                ["p2", "P2 · For trade", "Swap for other bottles"],
              ] as const
            ).map(([value, title, sub]) => (
              <div key={value} className="relative">
                <input
                  type="radio"
                  name="listing_type"
                  id={`${uid}-type-${value}`}
                  value={value}
                  checked={listingType === value}
                  onChange={() => {
                    setListingType(value);
                    clearError("price_php");
                    clearError("trade_preferences");
                    clearError("trade_value_notes");
                  }}
                  className="peer sr-only"
                />
                <label
                  htmlFor={`${uid}-type-${value}`}
                  className="flex min-h-16 cursor-pointer flex-col justify-center gap-0.5 rounded-lg border border-border bg-card px-3 py-2 text-sm transition-colors peer-checked:border-primary peer-checked:bg-primary/10 peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background"
                >
                  <span className="font-medium">{title}</span>
                  <span className="text-xs text-muted-foreground">{sub}</span>
                </label>
              </div>
            ))}
          </div>
        </fieldset>

        {isP1 ? (
          <Field
            id={fid("price_php")}
            label="Price (PHP)"
            required
            error={errors.price_php}
            hint="Whole pesos only."
          >
            <div className="relative">
              <span
                aria-hidden
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              >
                ₱
              </span>
              <Input
                id={fid("price_php")}
                inputMode="numeric"
                autoComplete="off"
                placeholder="2500"
                value={priceText}
                className="pl-8"
                aria-invalid={!!errors.price_php}
                aria-describedby={describedBy(
                  `${fid("price_php")}-hint`,
                  !!errors.price_php && `${fid("price_php")}-error`,
                )}
                onChange={(e) => {
                  setPriceText(e.target.value);
                  clearError("price_php");
                }}
              />
            </div>
          </Field>
        ) : (
          <>
            <Field
              id={fid("trade_preferences")}
              label="Trade preferences"
              required
              error={errors.trade_preferences}
              hint="What bottles or brands would you accept?"
            >
              <Textarea
                id={fid("trade_preferences")}
                rows={3}
                maxLength={1000}
                placeholder="e.g. Looking for Dior Sauvage EDP, Bleu de Chanel, or similar fresh scents"
                value={tradePrefs}
                aria-invalid={!!errors.trade_preferences}
                aria-describedby={describedBy(
                  `${fid("trade_preferences")}-hint`,
                  !!errors.trade_preferences &&
                    `${fid("trade_preferences")}-error`,
                )}
                onChange={(e) => {
                  setTradePrefs(e.target.value);
                  clearError("trade_preferences");
                }}
              />
            </Field>
            <Field
              id={fid("trade_value_notes")}
              label="Value notes"
              error={errors.trade_value_notes}
              hint="Optional. Helps buyers gauge a fair swap, e.g. ~₱3,000 value."
            >
              <Textarea
                id={fid("trade_value_notes")}
                rows={2}
                maxLength={500}
                value={tradeNotes}
                aria-invalid={!!errors.trade_value_notes}
                aria-describedby={describedBy(
                  `${fid("trade_value_notes")}-hint`,
                  !!errors.trade_value_notes &&
                    `${fid("trade_value_notes")}-error`,
                )}
                onChange={(e) => {
                  setTradeNotes(e.target.value);
                  clearError("trade_value_notes");
                }}
              />
            </Field>
          </>
        )}
      </Section>

      {/* Bottle */}
      <Section title="Bottle details">
        <Field id={fid("brand")} label="Brand" required error={errors.brand}>
          <BrandCombobox
            id={fid("brand")}
            brands={brands}
            value={brand}
            aria-invalid={!!errors.brand}
            onChange={(selection) => {
              setBrand(selection);
              clearError("brand");
            }}
          />
        </Field>

        {brand?.mode === "custom" && (
          <Field
            id={fid("brand_category")}
            label="Brand category"
            required
            hint="Helps others find this brand in the directory."
          >
            <Select
              value={customCategory}
              onValueChange={(v) => setCustomCategory(v as BrandCategory)}
            >
              <SelectTrigger id={fid("brand_category")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(BRAND_CATEGORY_LABELS) as BrandCategory[]).map(
                  (key) => (
                    <SelectItem key={key} value={key}>
                      {BRAND_CATEGORY_LABELS[key]}
                    </SelectItem>
                  ),
                )}
              </SelectContent>
            </Select>
          </Field>
        )}

        <Field
          id={fid("fragrance_name")}
          label="Fragrance name"
          required
          error={errors.fragrance_name}
        >
          <Input
            id={fid("fragrance_name")}
            maxLength={120}
            autoComplete="off"
            placeholder="e.g. Sauvage Elixir"
            value={fragranceName}
            aria-invalid={!!errors.fragrance_name}
            aria-describedby={describedBy(
              !!errors.fragrance_name && `${fid("fragrance_name")}-error`,
            )}
            onChange={(e) => {
              setFragranceName(e.target.value);
              clearError("fragrance_name");
            }}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            id={fid("concentration")}
            label="Concentration"
            required
            error={errors.concentration}
          >
            <Select
              value={concentration}
              onValueChange={(v) => {
                setConcentration(v);
                clearError("concentration");
              }}
            >
              <SelectTrigger
                id={fid("concentration")}
                aria-invalid={!!errors.concentration}
                aria-describedby={describedBy(
                  !!errors.concentration && `${fid("concentration")}-error`,
                )}
              >
                <SelectValue placeholder="Select concentration" />
              </SelectTrigger>
              <SelectContent>
                {concentrationOptions.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <Field
            id={fid("volume_ml")}
            label="Volume (ml)"
            required
            error={errors.volume_ml}
            hint="Total bottle size, e.g. 100. Decants like 5 or 10 are fine."
          >
            <Input
              id={fid("volume_ml")}
              inputMode="decimal"
              autoComplete="off"
              placeholder="100"
              value={volumeText}
              aria-invalid={!!errors.volume_ml}
              aria-describedby={describedBy(
                `${fid("volume_ml")}-hint`,
                !!errors.volume_ml && `${fid("volume_ml")}-error`,
              )}
              onChange={(e) => {
                setVolumeText(e.target.value);
                clearError("volume_ml");
              }}
            />
          </Field>
        </div>

        <Field
          id={fid("presentation")}
          label="Presentation"
          required
          error={errors.presentation}
        >
          <Select
            value={presentation}
            onValueChange={(v) => {
              setPresentation(v as PresentationStatus);
              clearError("presentation");
            }}
          >
            <SelectTrigger
              id={fid("presentation")}
              aria-invalid={!!errors.presentation}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(PRESENTATION_LABELS) as PresentationStatus[]).map(
                (key) => (
                  <SelectItem key={key} value={key}>
                    {PRESENTATION_LABELS[key]}
                  </SelectItem>
                ),
              )}
            </SelectContent>
          </Select>
        </Field>

        <Field
          id={fid("batch_code")}
          label="Batch code"
          error={errors.batch_code}
          hint="Helps buyers verify authenticity."
        >
          <Input
            id={fid("batch_code")}
            maxLength={40}
            autoComplete="off"
            value={batchCode}
            aria-invalid={!!errors.batch_code}
            aria-describedby={describedBy(
              `${fid("batch_code")}-hint`,
              !!errors.batch_code && `${fid("batch_code")}-error`,
            )}
            onChange={(e) => {
              setBatchCode(e.target.value);
              clearError("batch_code");
            }}
          />
        </Field>

        <Field
          id={fid("condition_notes")}
          label="Condition notes"
          error={errors.condition_notes}
          hint="Age, storage, how often it was used, any flaws."
        >
          <Textarea
            id={fid("condition_notes")}
            rows={3}
            maxLength={1000}
            value={conditionNotes}
            aria-invalid={!!errors.condition_notes}
            aria-describedby={describedBy(
              `${fid("condition_notes")}-hint`,
              !!errors.condition_notes && `${fid("condition_notes")}-error`,
            )}
            onChange={(e) => {
              setConditionNotes(e.target.value);
              clearError("condition_notes");
            }}
          />
        </Field>

        <Field id={fid("status")} label="Status" required error={errors.status}>
          <Select
            value={status}
            onValueChange={(v) => {
              setStatus(v as ListingStatus);
              clearError("status");
            }}
          >
            <SelectTrigger id={fid("status")} aria-invalid={!!errors.status}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(STATUS_LABELS) as ListingStatus[]).map((key) => (
                <SelectItem key={key} value={key}>
                  {STATUS_LABELS[key]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </Section>

      {/* Location */}
      <Section
        title="Location & contact"
        description="Buyers use this to find bottles near them."
      >
        <Field id={fid("region")} label="Region" required error={errors.region}>
          <Select value={regionCode} onValueChange={handleRegionChange}>
            <SelectTrigger
              id={fid("region")}
              aria-invalid={!!errors.region}
              aria-describedby={describedBy(
                !!errors.region && `${fid("region")}-error`,
              )}
            >
              <SelectValue placeholder="Select region" />
            </SelectTrigger>
            <SelectContent>
              {sortedRegions.map((r) => (
                <SelectItem key={r.code} value={r.code}>
                  {r.display_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        {showProvince && (
          <Field
            id={fid("province")}
            label="Province"
            required
            error={errors.province}
          >
            <Select value={provinceSel} onValueChange={handleProvinceChange}>
              <SelectTrigger
                id={fid("province")}
                aria-invalid={!!errors.province}
                aria-describedby={describedBy(
                  !!errors.province && `${fid("province")}-error`,
                )}
              >
                <SelectValue placeholder="Select province" />
              </SelectTrigger>
              <SelectContent>
                {regionProvinces.map((p) => (
                  <SelectItem key={p.code} value={p.code}>
                    {p.name}
                  </SelectItem>
                ))}
                {hasIndependentCities && (
                  <SelectItem value={NO_PROVINCE}>
                    Independent city (no province)
                  </SelectItem>
                )}
              </SelectContent>
            </Select>
          </Field>
        )}

        <Field
          id={fid("city")}
          label="City / municipality"
          required
          error={errors.city}
        >
          <Select
            value={cityCode}
            disabled={cityDisabled}
            onValueChange={(v) => {
              setCityCode(v);
              clearError("city");
            }}
          >
            <SelectTrigger
              id={fid("city")}
              aria-invalid={!!errors.city}
              aria-describedby={describedBy(
                !!errors.city && `${fid("city")}-error`,
              )}
            >
              <SelectValue placeholder={cityPlaceholder} />
            </SelectTrigger>
            <SelectContent>
              {cityOptions.map((c) => (
                <SelectItem key={c.code} value={c.code}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        <Field
          id={fid("meetup_area")}
          label="Meetup area"
          error={errors.meetup_area}
          hint="A public spot like a mall or MRT station is safest."
        >
          <Input
            id={fid("meetup_area")}
            maxLength={120}
            autoComplete="off"
            placeholder="e.g. SM North EDSA, near Starbucks"
            value={meetupArea}
            aria-invalid={!!errors.meetup_area}
            aria-describedby={describedBy(
              `${fid("meetup_area")}-hint`,
              !!errors.meetup_area && `${fid("meetup_area")}-error`,
            )}
            onChange={(e) => {
              setMeetupArea(e.target.value);
              clearError("meetup_area");
            }}
          />
        </Field>

        <Field
          id={fid("messenger_url")}
          label="Messenger link for this listing"
          error={errors.messenger_url}
          hint="Leave blank to use the Messenger link on your profile."
        >
          <Input
            id={fid("messenger_url")}
            type="text"
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            autoComplete="off"
            placeholder="m.me/yourname or facebook.com/yourname"
            value={messengerText}
            aria-invalid={!!errors.messenger_url}
            aria-describedby={describedBy(
              `${fid("messenger_url")}-hint`,
              !!errors.messenger_url && `${fid("messenger_url")}-error`,
            )}
            onChange={(e) => {
              setMessengerText(e.target.value);
              clearError("messenger_url");
            }}
          />
        </Field>
      </Section>

      {/* Photos */}
      <Section
        title="Photos"
        description={`Up to ${MAX_PHOTOS} photos (JPEG, PNG or WebP). Phone photos are resized automatically before upload. The first photo is the main one. Optional: mark juice level on exactly one photo — it does not have to be the main photo.`}
      >
        <div className="grid gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              id={fid("photos")}
              variant="outline"
              disabled={
                photos.length >= MAX_PHOTOS || submitting || preparingPhotos
              }
              aria-invalid={!!errors.photos}
              aria-describedby={describedBy(
                !!errors.photos && `${fid("photos")}-error`,
              )}
              onClick={() => fileInputRef.current?.click()}
              className="gap-2"
            >
              {preparingPhotos ? (
                <Spinner className="size-5 animate-spin" aria-hidden />
              ) : (
                <ImageSquare className="size-5" aria-hidden />
              )}
              {preparingPhotos ? "Preparing photos…" : "Add photos"}
            </Button>
            <span className="text-sm text-muted-foreground">
              {photos.length} of {MAX_PHOTOS} added
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/jpg,image/png,image/webp,image/*"
              multiple
              hidden
              tabIndex={-1}
              disabled={preparingPhotos || submitting}
              onChange={handleFilesSelected}
            />
          </div>
          {errors.photos && (
            <p id={`${fid("photos")}-error`} className="text-sm text-destructive">
              {errors.photos}
            </p>
          )}
          {photoNotices.length > 0 && (
            <ul
              role="status"
              className="list-disc space-y-0.5 pl-5 text-sm text-destructive"
            >
              {photoNotices.map((notice) => (
                <li key={notice}>{notice}</li>
              ))}
            </ul>
          )}
        </div>

        {photos.length > 0 && (
          <ol className="grid gap-3">
            {photos.map((photo, index) => {
              const open = openPhotoKey === photo.key;
              const panelId = `${uid}-photo-${photo.key}`;
              const otherHasJuice = photos.some(
                (p) => p.key !== photo.key && p.hasJuiceMark,
              );
              return (
                <li
                  key={photo.key}
                  className="rounded-lg border border-border bg-background p-3"
                >
                  <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photo.previewUrl}
                      alt={`Photo ${index + 1} preview`}
                      className="size-16 shrink-0 rounded-md bg-stone-900 object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                        Photo {index + 1}
                        {index === 0 && (
                          <Badge variant="gold" className="gap-1">
                            <Star className="size-3" weight="fill" aria-hidden />
                            Main
                          </Badge>
                        )}
                        {photo.hasJuiceMark && (
                          <Badge variant="secondary" className="gap-1">
                            Juice mark
                          </Badge>
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {photo.hasJuiceMark
                          ? `${photo.juicePercentage}% juice (only mark on this listing)`
                          : otherHasJuice
                            ? "Juice already marked on another photo"
                            : "No juice level marked"}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="gap-1.5"
                      aria-expanded={open}
                      aria-controls={panelId}
                      onClick={() => setOpenPhotoKey(open ? null : photo.key)}
                    >
                      {open ? (
                        <CaretUp className="size-4" aria-hidden />
                      ) : (
                        <CaretDown className="size-4" aria-hidden />
                      )}
                      {open
                        ? "Hide juice tool"
                        : photo.hasJuiceMark
                          ? "Edit juice level"
                          : otherHasJuice
                            ? "Move juice mark here"
                            : "Mark juice level"}
                    </Button>
                    {photo.hasJuiceMark && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => clearJuiceMark(photo.key)}
                      >
                        Remove juice mark
                      </Button>
                    )}
                    {index > 0 && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => makePrimary(photo.key)}
                      >
                        Make main
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-label={`Move photo ${index + 1} earlier`}
                      disabled={index === 0}
                      onClick={() => movePhoto(photo.key, -1)}
                    >
                      <ArrowUp className="size-4" aria-hidden />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-label={`Move photo ${index + 1} later`}
                      disabled={index === photos.length - 1}
                      onClick={() => movePhoto(photo.key, 1)}
                    >
                      <ArrowDown className="size-4" aria-hidden />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="gap-1.5 text-destructive"
                      onClick={() => removePhoto(photo.key)}
                    >
                      <Trash className="size-4" aria-hidden />
                      Remove
                      <span className="sr-only"> photo {index + 1}</span>
                    </Button>
                  </div>

                  {/* Only the open photo mounts an estimator (it uses a fixed input id). */}
                  {open && (
                    <div id={panelId} className="mt-4">
                      <JuiceEstimator
                        imageUrl={photo.previewUrl}
                        alt={`Photo ${index + 1}. Drag the lines to mark the juice level.`}
                        fullY={photo.fullY}
                        bottomY={photo.bottomY}
                        currentY={photo.currentY}
                        downloadName={`juicelebl-photo-${index + 1}-juice.png`}
                        onChange={(value) => updatePhoto(photo.key, value)}
                      />
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </Section>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
        <Button asChild variant="ghost">
          <Link
            href={
              mode === "edit" && initialListing
                ? `/listings/${initialListing.id}`
                : "/"
            }
          >
            Cancel
          </Link>
        </Button>
        <div className="flex flex-col items-stretch gap-1 sm:items-end">
          <Button
            type="submit"
            size="lg"
            disabled={submitting || preparingPhotos}
            className="gap-2"
          >
            {submitting && (
              <Spinner className="size-5 animate-spin" aria-hidden />
            )}
            {submitting
              ? submitStatus ?? "Saving…"
              : mode === "create"
                ? "Publish listing"
                : "Save changes"}
          </Button>
          {submitting && submitStatus ? (
            <p className="text-xs text-muted-foreground" aria-live="polite">
              Stay on this page until it finishes.
            </p>
          ) : null}
        </div>
      </div>
    </form>
  );
}
