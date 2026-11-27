from pathlib import Path

Path("scripts/add_am_brand.sql").write_text(
    """insert into public.brands (name, slug, category, is_preset)
values ('A&M', 'a-and-m', 'pinoy'::public.brand_category, true)
on conflict (slug) do update set
  name = excluded.name,
  category = excluded.category,
  is_preset = true;
""",
    encoding="utf-8",
)

Path("scripts/verify_am.sql").write_text(
    "select name, slug, category from brands where slug = 'a-and-m';\n",
    encoding="utf-8",
)

print("ok")
