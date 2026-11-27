const ALIASES: Record<string, string> = {
  ysl: "yves-saint-laurent",
  jpg: "jean-paul-gaultier",
  "d-and-g": "dolce-and-gabbana",
  dg: "dolce-and-gabbana",
  armani: "giorgio-armani",
  mfk: "maison-francis-kurkdjian",
};

export function slugifyBrand(input: string): string {
  const normalized = input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return ALIASES[normalized] ?? normalized;
}

export function displayBrandName(input: string): string {
  const trimmed = input.trim().replace(/\s+/g, " ");
  if (!trimmed) return "";
  // Preserve intentional short all-caps brands (HMNS, OXGN)
  if (/^[A-Z0-9&.]+$/.test(trimmed) && trimmed.length <= 8) {
    return trimmed;
  }
  return trimmed
    .split(" ")
    .map((part) => {
      if (part.toLowerCase() === "and" || part === "&") return part === "&" ? "&" : "and";
      if (part.toLowerCase() === "co." || part.toLowerCase() === "co") return "Co.";
      if (part.toLowerCase() === "iii") return "III";
      return part.charAt(0).toUpperCase() + part.slice(1);
    })
    .join(" ");
}
