export type BrandCategory =
  | "designer_niche"
  | "middle_eastern"
  | "indonesian"
  | "pinoy";

export type ListingType = "p1" | "p2";
export type ListingStatus = "available" | "reserved" | "sold";

export type PresentationStatus =
  | "full_presentation"
  | "no_box_cap_included"
  | "no_cap"
  | "tester_unboxed"
  | "other";

export type Brand = {
  id: string;
  name: string;
  slug: string;
  category: BrandCategory;
  is_preset: boolean;
};

export type Region = {
  code: string;
  name: string;
  display_name: string;
  is_ncr: boolean;
  sort_order: number;
};

export type Province = {
  code: string;
  region_code: string;
  name: string;
};

export type City = {
  code: string;
  region_code: string;
  province_code: string | null;
  name: string;
  is_city: boolean;
  is_municipality: boolean;
};

export type Profile = {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  messenger_url: string | null;
};

export type ListingPhoto = {
  id: string;
  listing_id: string;
  storage_path: string;
  sort_order: number;
  is_primary: boolean;
  full_y: number;
  bottom_y: number;
  current_y: number;
  juice_percentage: number;
  juice_manually_tuned: boolean;
  /** When false, the photo is display-only and has no juice overlay. */
  has_juice_mark: boolean;
};

export type Listing = {
  id: string;
  seller_id: string;
  listing_type: ListingType;
  price_php: number | null;
  trade_preferences: string | null;
  trade_value_notes: string | null;
  brand_id: string;
  fragrance_name: string;
  concentration: string;
  volume_ml: number;
  presentation: PresentationStatus;
  batch_code: string | null;
  condition_notes: string | null;
  status: ListingStatus;
  region_code: string;
  province_code: string | null;
  city_code: string;
  meetup_area: string | null;
  messenger_url: string | null;
  juice_percentage: number | null;
  created_at: string;
  updated_at: string;
  brands?: Brand | null;
  regions?: Region | null;
  provinces?: Province | null;
  cities?: City | null;
  profiles?: Profile | null;
  listing_photos?: ListingPhoto[];
};

export const BRAND_CATEGORY_LABELS: Record<BrandCategory, string> = {
  designer_niche: "Designer & Niche",
  middle_eastern: "Middle Eastern",
  indonesian: "Indonesian",
  pinoy: "Filipino",
};

export const PRESENTATION_LABELS: Record<PresentationStatus, string> = {
  full_presentation: "Full presentation (Box + Cap)",
  no_box_cap_included: "No box (Cap included)",
  no_cap: "No cap",
  tester_unboxed: "Tester / Unboxed",
  other: "Other",
};

export const STATUS_LABELS: Record<ListingStatus, string> = {
  available: "Available",
  reserved: "Reserved",
  sold: "Sold",
};

export const CONCENTRATIONS = [
  "EDP",
  "EDT",
  "Parfum",
  "Extrait",
  "Cologne",
  "EDC",
  "Body Mist",
  "Oil",
  "Other",
] as const;
