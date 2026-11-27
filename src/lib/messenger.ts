const HANDLE_RE = /^(?!.*\.\.)(?!\.)[A-Za-z0-9.]{5,50}(?<!\.)$/;
const NUMERIC_ID_RE = /^\d{5,}$/;

export type MessengerResult =
  | { ok: true; url: string; handle: string }
  | { ok: false; error: string };

function cleanHandle(value: string): string {
  return value.trim().replace(/^@+/, "");
}

export function normalizeMessenger(input: string | null | undefined): MessengerResult {
  if (!input || !input.trim()) {
    return { ok: false, error: "Messenger link is required." };
  }

  const raw = input.trim();

  // Bare handle or @handle
  if (!/^https?:\/\//i.test(raw) && !raw.includes("/")) {
    const handle = cleanHandle(raw);
    if (NUMERIC_ID_RE.test(handle) || HANDLE_RE.test(handle)) {
      return { ok: true, url: `https://m.me/${handle}`, handle };
    }
    return {
      ok: false,
      error: "Enter a Messenger username or a Facebook / m.me link.",
    };
  }

  let url: URL;
  try {
    url = new URL(raw.startsWith("http") ? raw : `https://${raw}`);
  } catch {
    return { ok: false, error: "That Messenger link is not a valid URL." };
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return { ok: false, error: "Only http(s) Messenger links are allowed." };
  }

  if (url.username || url.password) {
    return { ok: false, error: "Messenger links cannot include credentials." };
  }

  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const allowedHosts = new Set([
    "m.me",
    "facebook.com",
    "fb.com",
    "www.facebook.com",
    "www.fb.com",
    "messenger.com",
    "www.messenger.com",
  ]);

  // hostname after stripping www.
  const normalizedHost = host.replace(/^www\./, "");
  if (
    !allowedHosts.has(host) &&
    !["m.me", "facebook.com", "fb.com", "messenger.com"].includes(normalizedHost)
  ) {
    return { ok: false, error: "Only Facebook or Messenger links are allowed." };
  }

  const parts = url.pathname.split("/").filter(Boolean);

  if (normalizedHost === "m.me" || normalizedHost === "messenger.com") {
    if (parts.length !== 1) {
      return { ok: false, error: "Use a simple m.me/<username> link." };
    }
    const handle = cleanHandle(decodeURIComponent(parts[0]));
    if (!(NUMERIC_ID_RE.test(handle) || HANDLE_RE.test(handle))) {
      return { ok: false, error: "That Messenger username looks invalid." };
    }
    return { ok: true, url: `https://m.me/${handle}`, handle };
  }

  // facebook.com / fb.com
  if (url.searchParams.has("id") && parts[0] === "profile.php") {
    const id = url.searchParams.get("id") ?? "";
    if (!NUMERIC_ID_RE.test(id)) {
      return { ok: false, error: "That Facebook profile id looks invalid." };
    }
    if ([...url.searchParams.keys()].some((k) => k !== "id")) {
      return { ok: false, error: "Remove extra query parameters from the link." };
    }
    return { ok: true, url: `https://m.me/${id}`, handle: id };
  }

  if (parts.length !== 1) {
    return { ok: false, error: "Use a profile URL like facebook.com/username." };
  }

  const handle = cleanHandle(decodeURIComponent(parts[0]));
  if (!(NUMERIC_ID_RE.test(handle) || HANDLE_RE.test(handle))) {
    return { ok: false, error: "That Facebook username looks invalid." };
  }

  if ([...url.searchParams.keys()].length > 0) {
    return { ok: false, error: "Remove query parameters from the Messenger link." };
  }

  return { ok: true, url: `https://m.me/${handle}`, handle };
}

export function resolveListingMessenger(
  listingOverride: string | null | undefined,
  profileDefault: string | null | undefined,
): string | null {
  const fromListing = listingOverride?.trim()
    ? normalizeMessenger(listingOverride)
    : null;
  if (fromListing?.ok) return fromListing.url;

  const fromProfile = profileDefault?.trim()
    ? normalizeMessenger(profileDefault)
    : null;
  if (fromProfile?.ok) return fromProfile.url;

  return null;
}
