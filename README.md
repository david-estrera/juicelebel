# JuiceLebl

Second-hand perfume marketplace for Pinoy fragheads. Browse P1 (for sale) and P2 (for trade) bottles with Philippine location filters, juice-level photos, and Messenger contact.

## Stack

- Next.js App Router + TypeScript + Tailwind + shadcn-style UI
- Supabase Auth (Google), Postgres with RLS, Storage (`listing-photos`)

## Setup

1. Copy `.env.example` to `.env.local` and fill:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
SUPABASE_SECRET_KEY=sb_secret_...
```

2. In the Supabase dashboard:
   - Authentication → Providers → enable **Google**
   - Authentication → URL configuration → add redirect `http://localhost:3000/auth/callback` (and your production URL)

3. Apply SQL in `supabase/migrations/` if the project is empty (schema + brand/location seeds).

4. Install and run:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Prefer a 375px phone viewport while checking the directory and listing form.

## Scripts

- `npm run dev` — local app
- `npm run build` — production build
- `npm test` — unit tests (slug, Messenger, juice math, NCR province skip)
- `npm run lint` — ESLint

## Notes

- Listing photos upload to the public `listing-photos` bucket under `{userId}/{listingId}/…`
- Seller Messenger links are normalized to `https://m.me/<username>`
- Metro Manila (NCR) skips the province step; Pateros is included as an NCR municipality
