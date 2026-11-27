"""Generate brand + PSGC seed SQL for JuiceLebl."""

from __future__ import annotations

import json
import re
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PSGC = ROOT / ".tmp-psgc"
OUT = ROOT / "supabase" / "migrations" / "20261126000200_seed_brands_locations.sql"

BRANDS: list[tuple[str, str]] = [
    # designer_niche
    ("Chanel", "designer_niche"),
    ("Dior", "designer_niche"),
    ("Giorgio Armani", "designer_niche"),
    ("Dolce & Gabbana", "designer_niche"),
    ("Yves Saint Laurent", "designer_niche"),
    ("Jean Paul Gaultier", "designer_niche"),
    ("Versace", "designer_niche"),
    ("Jo Malone", "designer_niche"),
    ("Le Labo", "designer_niche"),
    ("Maison Margiela", "designer_niche"),
    ("Maison Francis Kurkdjian", "designer_niche"),
    ("Parfums de Marly", "designer_niche"),
    ("Kilian", "designer_niche"),
    ("Tom Ford", "designer_niche"),
    ("Creed", "designer_niche"),
    ("Bvlgari", "designer_niche"),
    # middle_eastern
    ("Lattafa", "middle_eastern"),
    ("Afnan", "middle_eastern"),
    ("Armaf", "middle_eastern"),
    ("Rasasi", "middle_eastern"),
    ("Maison Alhambra", "middle_eastern"),
    ("French Avenue", "middle_eastern"),
    ("Swiss Arabian", "middle_eastern"),
    ("Al Haramain", "middle_eastern"),
    ("Rayhaan", "middle_eastern"),
    ("Fragrance World", "middle_eastern"),
    ("Orientica", "middle_eastern"),
    ("Ajmal", "middle_eastern"),
    # indonesian
    ("HMNS", "indonesian"),
    ("Mykonos", "indonesian"),
    ("Project 1945", "indonesian"),
    ("Alchemist Fragrance", "indonesian"),
    ("HINT Fragrance", "indonesian"),
    ("Fraghead", "indonesian"),
    ("Velixir", "indonesian"),
    ("SAFF & Co.", "indonesian"),
    ("Scarlett", "indonesian"),
    ("Onix Fragrance", "indonesian"),
    ("Carl & Claire", "indonesian"),
    ("Oaken Lab", "indonesian"),
    # pinoy
    ("Tadhana", "pinoy"),
    ("Wren Atelier", "pinoy"),
    ("Otterhaus", "pinoy"),
    ("anino", "pinoy"),
    ("Olfaction", "pinoy"),
    ("Olfacto Perfumery", "pinoy"),
    ("GP Fragrances", "pinoy"),
    ("Siáge Fragrances", "pinoy"),
    ("Oscar Mejia III", "pinoy"),
    ("Parfums Astraux", "pinoy"),
    ("The Boar Grooming Co.", "pinoy"),
    ("Orca Parfums", "pinoy"),
    ("Ysven", "pinoy"),
    ("Sunnies Fragrance", "pinoy"),
    ("Aficionado", "pinoy"),
    ("Zen Zest", "pinoy"),
    ("OXGN", "pinoy"),
    ("A&M", "pinoy"),
]


def slugify(name: str) -> str:
    text = unicodedata.normalize("NFKD", name)
    text = "".join(ch for ch in text if not unicodedata.combining(ch))
    text = text.lower().replace("&", " and ")
    text = re.sub(r"[^a-z0-9]+", "-", text)
    return text.strip("-")


def sql_str(value: str) -> str:
    return "'" + value.replace("'", "''") + "'"


def main() -> None:
    regions = json.loads((PSGC / "regions.json").read_text(encoding="utf-8"))
    provinces = json.loads((PSGC / "provinces.json").read_text(encoding="utf-8"))
    cities = json.loads((PSGC / "cities-municipalities.json").read_text(encoding="utf-8"))

    lines: list[str] = [
        "-- Seed brands and Philippine locations (PSGC June 2022)",
        "",
        "-- Brands",
        "insert into public.brands (name, slug, category, is_preset) values",
    ]

    brand_rows = []
    for name, category in BRANDS:
        brand_rows.append(
            f"  ({sql_str(name)}, {sql_str(slugify(name))}, '{category}'::public.brand_category, true)"
        )
    lines.append(",\n".join(brand_rows) + ";")
    lines.append("")

    lines.append("-- Regions")
    lines.append(
        "insert into public.regions (code, name, display_name, is_ncr, sort_order) values"
    )
    region_rows = []
    for idx, region in enumerate(regions):
        code = region["code"]
        name = region["name"]
        is_ncr = code == "130000000"
        display = "Metro Manila" if is_ncr else name
        region_rows.append(
            f"  ({sql_str(code)}, {sql_str(name)}, {sql_str(display)}, {'true' if is_ncr else 'false'}, {idx})"
        )
    lines.append(",\n".join(region_rows) + ";")
    lines.append("")

    lines.append("-- Provinces")
    lines.append("insert into public.provinces (code, region_code, name) values")
    province_rows = []
    for province in provinces:
        province_rows.append(
            f"  ({sql_str(province['code'])}, {sql_str(province['regionCode'])}, {sql_str(province['name'])})"
        )
    lines.append(",\n".join(province_rows) + ";")
    lines.append("")

    lines.append("-- Cities and municipalities")
    lines.append(
        "insert into public.cities (code, region_code, province_code, name, is_city, is_municipality) values"
    )
    city_rows = []
    for city in cities:
        province = city.get("provinceCode")
        province_sql = "null" if not province else sql_str(str(province))
        city_rows.append(
            "  ("
            f"{sql_str(city['code'])}, "
            f"{sql_str(city['regionCode'])}, "
            f"{province_sql}, "
            f"{sql_str(city['name'])}, "
            f"{'true' if city.get('isCity') else 'false'}, "
            f"{'true' if city.get('isMunicipality') else 'false'}"
            ")"
        )
    lines.append(",\n".join(city_rows) + ";")
    lines.append("")

    OUT.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Wrote {OUT}")
    print(f"brands={len(BRANDS)} regions={len(regions)} provinces={len(provinces)} cities={len(cities)}")


if __name__ == "__main__":
    main()
