# Matangi Kitchen Hub Catalog

Product management and public catalog application for a home kitchen in Surat, built with Next.js (App Router, TypeScript), Tailwind CSS, Neon Postgres, Drizzle ORM, and Auth.js v5 (Google OAuth).

## Tech Stack

- **Framework:** Next.js 16 (App Router, TypeScript)
- **Styling:** Tailwind CSS v4 + Poppins (`next/font/google`)
- **Database:** Neon Postgres (`@neondatabase/serverless` `neon-http`) + Drizzle ORM & `drizzle-kit`
- **Auth:** Auth.js v5 (`next-auth@beta`) with `@auth/drizzle-adapter`, JWT sessions, Google provider only
- **Validation & UI:** `zod`, `lucide-react`, `sonner`, `qrcode`
- **Testing:** Vitest (pure functions)
- **Hosting:** Vercel Hobby (Singapore `sin1`)

---

## 1. Brand Logos & Icons

Place your brand logo files in `public/brand/`:
- `public/brand/full_logo.png`
- `public/brand/transparent_logo.png`

Then regenerate the Next.js app icons (`src/app/icon.png` and `src/app/apple-icon.png`):

```bash
npm run icons
```

---

## 2. Neon Postgres Setup (Singapore)

1. Create a free project in [Neon](https://neon.tech) and select the **Singapore (`aws-ap-southeast-1`)** region.
2. Copy both connection strings from the Neon dashboard:
   - **Pooled connection string** (contains `-pooler` in the hostname) → `DATABASE_URL`
   - **Direct connection string** (without `-pooler`) → `DIRECT_URL`

---

## 3. Google OAuth Setup

1. Open [Google Cloud Console](https://console.cloud.google.com/) → **APIs & Services** → **Credentials**.
2. Create an **OAuth 2.0 Client ID** (Application type: **Web application**).
3. Add **Authorized JavaScript origins**:
   - Local: `http://localhost:3000`
   - Production: `https://<your-vercel-domain>`
4. Add **Authorized redirect URIs**:
   - Local: `http://localhost:3000/api/auth/callback/google`
   - Production: `https://<your-vercel-domain>/api/auth/callback/google`
5. Copy the **Client ID** (`AUTH_GOOGLE_ID`) and **Client Secret** (`AUTH_GOOGLE_SECRET`).

---

## 4. Environment Variables

Copy `.env.example` to `.env.local` and fill in the values:

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Neon **pooled** Postgres URL used by the app at runtime (`neon-http`). |
| `DIRECT_URL` | Yes | Neon **direct** (non-pooled) Postgres URL used by `drizzle-kit` migrations. |
| `AUTH_SECRET` | Yes | Random 32+ byte secret for Auth.js JWT signing (`npx auth secret` or `openssl rand -base64 32`). |
| `AUTH_GOOGLE_ID` | Yes | Google OAuth 2.0 Client ID. |
| `AUTH_GOOGLE_SECRET` | Yes | Google OAuth 2.0 Client Secret. |
| `ALLOWED_ADMIN_EMAILS` | Yes* | Comma-separated list of Google email addresses permitted to sign in to `/admin` (*fallback to `ALLOWED_ADMIN_EMAIL` if unset). |
| `ALLOWED_ADMIN_EMAIL` | No | Legacy single-email allowlist fallback when `ALLOWED_ADMIN_EMAILS` is not set. |
| `DB_STORAGE_LIMIT_MB` | No | Neon Postgres storage limit in MB (default `1024`). |
| `STORAGE_RESERVE_MB` | No | Reserved space in MB kept free for catalog data (default `200`). |
| `SITE_URL` | Yes | Absolute public site URL without trailing slash (e.g. `https://mkh.vercel.app`) for canonical URLs and share links. |

---

## 5. Database Migrations & Seed

Apply the Drizzle schema migrations and run the idempotent seed script (`"Snacks"` category + `"Ready to Cook"`, `"Ready to Eat"`, `"Not Fried"` tags):

```bash
npm run db:migrate
npm run db:seed
```

---

## 6. Local Development & Checks

```bash
npm install
npm run dev
```

Admin routes (protected by Google OAuth + `ALLOWED_ADMIN_EMAILS` / `ALLOWED_ADMIN_EMAIL`):
- `/admin` — Dashboard summary, recent edits/price changes, storage gauge, and quick actions
- `/admin/categories` — Category & group tree management
- `/admin/tags` — Tag management
- `/admin/featured` — Featured product curation & drag-and-drop hero/recommended ordering
- `/admin/discounts` — Timed or scheduled percentage/flat discounts with product preview
- `/admin/products` — Product catalog management, DB-backed column sorting, bulk actions, drag-and-drop reorder mode, variants, options, and price history
- `/admin/products/prices` — Bulk price updates with mandatory preview, rounding, and 7-day undo
- `/admin/products/export` — Admin-only CSV export (UTF-8 with BOM, one row per variant)
- `/admin/storage` — Read-only Neon database & image storage meter
- `/admin/qr` — Branded client-side QR code generator (`SITE_URL/catalog`), SVG/PNG download, and A4/A5 print poster
- `/admin/settings` — Business profile, contact/WhatsApp, opening hours, enquiry toggle, notice banner, SEO, and **Settings JSON Export** (`/admin/settings/export`)

Public routes (no login required, cached with Next.js `"use cache"` + `cacheTag("catalog")` and invalidated via `updateTag("catalog")` on every admin mutation):
- `/` — Compact landing page with hero product highlight, active offers, recommended products, notice banner, and minimal footer
- `/catalog` — Public product catalog with instant search, filters popover/sheet, variant & option selection, grid/list layout, URL-synced state, and browser-only WhatsApp enquiry basket
- `/catalog/[slug]` — Product detail page with image gallery, variant/option chips, enquiry controls, sharing, Open Graph tags, and JSON-LD `Product` schema
- `/catalog/price-list` — Print-optimised A4 price list with URL-synced category & sold-out filters
- `/offline` — Offline fallback page backed by the PWA service worker (`public/sw.js`)
- `/sitemap.xml` & `/robots.txt` — SEO sitemap and crawler rules

### Admin Bulk Tools & CSV Export
- **Bulk Actions (`/admin/products`):** Select rows on the current page or up to 500 matching the active filters to atomically publish (archived products excluded), unpublish, archive, restore, update availability, move category/group, or add/remove tags.
- **Bulk Price Updates (`/admin/products/prices`):** Apply percentage, flat, or exact price changes with optional half-up rounding (₹1, ₹5, ₹10), mandatory preview table, bounds checking (`₹0.01`–`₹99,999.99`), and 7-day batch undo (skipping variants edited since).
- **Drag-and-Drop Ordering:** `@dnd-kit` drag handles (plus Up/Down keyboard fallback) on `/admin/categories` and in **Reorder products** mode on `/admin/products` (when filtered to a category/group).
- **CSV Export (`GET /admin/products/export`):** Exports the active filter (or all products), one row per variant, UTF-8 with BOM (`\uFEFF`) for Gujarati/Hindi Excel compatibility, formula-injection protection (`'`), and dated filename (`mkh-products-YYYY-MM-DD.csv`). Columns: `product_slug`, `name`, `name_gu`, `name_hi`, `category`, `group`, `status`, `availability`, `badge`, `tags`, `description`, `ingredients`, `allergens`, `nutritional_info`, `is_perishable`, `shelf_life_days`, `variant_label`, `price`, `unit`, `pack_size`, `min_order_qty`, `variant_default`, `variant_available`.

### Product Images & Media Rules
- **Storage:** Images are stored in Neon Postgres (`product_images` table) as WebP `fullData` and `thumbData` (`bytea`), with cascade delete when a product is deleted.
- **Limits:** Maximum **5 images per product**, max **8 MB** and **50 megapixels** per upload.
- **Formats & Security:** Only **JPEG, PNG, and WebP** (verified via magic bytes; SVGs and non-image files are rejected). EXIF orientation is auto-applied and all metadata (including GPS) is stripped.
- **Optimization:** Client compresses to `<= 1600px` (`<= 3 MB`) before upload; server generates a `full` WebP (`<= 1200px`, `<= 200 KB`), a `thumb` WebP (`<= 400px`, `<= 60 KB`), and a ~16px blur placeholder.
- **Serving (`/img/[id]/[size]`):** Publicly cached (`immutable`, `ETag`/304) only for `published` products; `draft` and `archived` product images return `404` unless requested by a signed-in admin.

Verification commands:

```bash
npm run lint
npx tsc --noEmit
npm test
npm run build
```

Health check endpoint:
- `GET /api/health` executes `SELECT 1` against Neon and returns `{"status":"ok"}` (`200`) or `{"status":"error"}` (`500`) without exposing secrets or data.

---

## 7. Database Backup & Restore (`pg_dump` / `pg_restore`)

Because product photos (`bytea`), variants, options, discounts, price history, and business settings all live in Neon Postgres, a single `pg_dump` against `DIRECT_URL` captures a complete consistent snapshot. Use the **non-pooled `DIRECT_URL`** (never the `-pooler` `DATABASE_URL`).

### Create a Full Backup (Custom Archive Format — Recommended)

```bash
# Compressed binary dump (includes bytea images cleanly, supports selective restore)
pg_dump "$DIRECT_URL" \
  --format=custom \
  --no-owner \
  --no-acl \
  --file="mkh-backup-$(date +%Y-%m-%d).dump"
```

Plain SQL backup (human-inspectable, larger due to `bytea` hex encoding):

```bash
pg_dump "$DIRECT_URL" \
  --format=plain \
  --no-owner \
  --no-acl \
  --file="mkh-backup-$(date +%Y-%m-%d).sql"
```

You can also download lightweight exports anytime from `/admin/products/export` (CSV of catalog + variants) and `/admin/settings/export` (JSON snapshot of `business_settings`).

### Restore into a Target Neon Branch or Database

Always test restores against a fresh Neon branch first before replacing production data.

```bash
# Option A: Restore from custom .dump archive
pg_restore "$TARGET_DIRECT_URL" \
  --clean \
  --if-exists \
  --no-owner \
  --no-acl \
  "mkh-backup-YYYY-MM-DD.dump"

# Option B: Restore from plain .sql file
psql "$TARGET_DIRECT_URL" -v ON_ERROR_STOP=1 -f "mkh-backup-YYYY-MM-DD.sql"
```

After restoring:
1. Run `npm run db:migrate` (verify Drizzle schema migrations match cleanly).
2. Hit `GET /api/health` (`{"status":"ok"}`) and verify published products and images load on `/catalog`.

---

## 8. Deploying to Vercel (Singapore `sin1`)

1. Push the repository to GitHub and import it into [Vercel](https://vercel.com) (Hobby tier).
2. **Function Region:** `vercel.json` sets `"regions": ["sin1"]` (Singapore) to match the Neon Singapore region and minimize database latency. You can also confirm this in **Vercel Project Settings → Functions → Function Region (`sin1`)**.
3. Add all environment variables from the table above in **Vercel Project Settings → Environment Variables**.
4. Deploy. Once live, add your production domain to Google OAuth **Authorized JavaScript origins** and **Authorized redirect URIs** (`https://<your-domain>/api/auth/callback/google`).
5. Verify `https://<your-domain>/api/health` returns `{"status":"ok"}`.
