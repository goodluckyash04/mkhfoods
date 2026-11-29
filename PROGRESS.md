# Matangi Kitchen Hub Catalog — Progress

## Phase 1: Simple Deployable Skeleton

### Chunk 1 — Project setup
- [x] Scaffold Next.js (App Router, TypeScript, Tailwind CSS, ESLint, `src/` directory)
- [x] Clean folder structure: `src/app`, `src/components`, `src/lib`, `src/db`
- [x] Brand theme tokens in CSS variables (`#667eea` -> `#764ba2` primary purple gradient, no black for brand name)
- [x] Poppins font via `next/font/google`
- [x] Shared `<BrandName />` component driven by a constant
- [x] Header and app icons (`src/app/icon.png`, `src/app/apple-icon.png`) wired for `public/brand/` logos (`full_logo.png`, `transparent_logo.png`)
- [x] Responsive layout from 320px to ultrawide using a fluid container
- [x] `.env.example` (variable names only)
- [x] Verify `npm run lint`, `npx tsc --noEmit`, `npm run build`

### Chunk 2 — Database and auth
- [x] Neon Postgres connection (`neon-http` driver) with pooled URL (`DATABASE_URL`) and direct URL (`DIRECT_URL`)
- [x] Drizzle ORM + `drizzle-kit` setup and Auth.js v5 Drizzle schema (JWT session strategy)
- [x] Google login only via Auth.js v5 with `ALLOWED_ADMIN_EMAIL` enforcement in `signIn` callback + friendly rejection page
- [x] Pure `isAdminEmail()` helper with Vitest unit tests
- [x] Routes: `/` (public landing with brand, tagline, "View catalog" button), `/catalog` (public placeholder), `/login` (Google sign-in, redirects to `/admin` if active session), `/admin` (admin-only dashboard shell with desktop sidebar & mobile bottom bar for Products, Categories, Settings, plus compact sign-out row)
- [x] Verify `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`

### Chunk 3 — Deploy
- [x] `vercel.json` / project settings notes with Singapore (`sin1`) function region
- [x] `README.md` with Neon (Singapore), Google OAuth setup, env var table, migrations, and Vercel deployment steps
- [x] `/api/health` route performing a trivial DB query and returning `ok`
- [x] Security headers in `next.config.ts` (`X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options` / `CSP frame-ancestors`, `Permissions-Policy`)
- [x] Deployment & full manual test checklist
- [x] Verify `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`

---

## Phase 2: Taxonomy, Products and Variants (Admin Side Only)

### Chunk 1 — Schema and seed (additive migration)
- [x] Drizzle schema: `categories` (max depth 1), `tags`, `products`, `product_tags`, `product_variants`, `price_history`, enums, constraints, and indexes
- [x] Additive SQL migration via `drizzle-kit generate` and applied via `drizzle-kit migrate`
- [x] Idempotent seed script (`Ready to Cook`, `Ready to Eat`, `Not Fried` tags; `Snacks` top-level category)
- [x] Pure helpers with Vitest tests: `slugify`, `uniqueSlug`, `validateVariants`
- [x] Verify `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`

### Chunk 2 — Categories and tags screens (`/admin/categories`, `/admin/tags`)
- [x] `/admin/categories`: proper tree list (top-level rows with groups indented beneath), product counts, add category/group (inline dialog), rename, up/down reorder, archive/restore (no hard delete if products exist)
- [x] `/admin/tags`: list with icon, name, product count, add/rename/archive/restore
- [x] Empty states, inline validation errors, duplicate-name errors, and `sonner` toasts
- [x] Verify `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`

### Chunk 3 — Products list (`/admin/products`)
- [x] Status tabs (`Published | Draft | Archived | All` with counts, default `Published`)
- [x] URL-backed search (debounced; name, nameGu, nameHi, description), filters (category/group, tag, availability), sort (name, newest, default-variant price), and pagination (20/page)
- [x] Desktop table & mobile cards (< 640px) with quick actions (publish/unpublish, sold out/available, edit, duplicate, archive/restore)
- [x] Verify `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`

### Chunk 4 — Product create and edit
- [x] Form sections: Basics, Variants (pre-filled "Regular", repeatable rows, default radio, add/remove/reorder), Availability & Status, Food details (perishable + shelf life), Names in other languages (collapsed)
- [x] Auto-slug with advanced edit toggle + duplicate-name warning (not blocking)
- [x] Save as draft / publish, `price_history` tracking on variant price changes + collapsible history list
- [x] Duplicate product (`"<name> (copy)"` as draft), archive/restore with confirmation, unsaved-changes warning
- [x] Verify `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`

### Chunk 5 — Verification
- [x] Full end-to-end flow & non-admin action rejection verification
- [x] Index & query review (no N+1 on products list)
- [x] Update `README.md` and `PROGRESS.md`
- [x] Verify `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`
