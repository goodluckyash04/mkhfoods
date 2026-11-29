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

---

## Phase 3: Product Images and Media

### Chunk 1 — Schema and image processing library
- [x] Additive migration for `product_images` (`bytea` fullData/thumbData, partial unique index for primary, max 5 per product)
- [x] Metadata-only query helper (never selecting `fullData` or `thumbData` in list/form queries)
- [x] Install `sharp` and implement `src/lib/images/process.ts` (magic-byte check for JPEG/PNG/WebP only, no SVG, <= 8 MB & <= 50 MP, EXIF auto-rotate + strip all metadata, WebP full <= 200 KB & thumb <= 60 KB, ~16px blurDataUrl, version hash)
- [x] Pure helpers with Vitest tests: `computeTargetSize`, `canAddImage`, `nextPrimaryAfterDelete`, `reorder`, `checkStorageBudget`
- [x] Add `DB_STORAGE_LIMIT_MB` and `STORAGE_RESERVE_MB` to `.env.example`
- [x] Verify `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`

### Chunk 2 — Upload flow (admin)
- [x] Client-side compression utility (`createImageBitmap` + `canvas`, <= 1600px, WebP 0.8 / JPEG fallback, <= 3 MB check, HEIC/HEIF message)
- [x] Server Action `uploadProductImage(productId, formData)` + primary/reorder/alt-text/delete actions
- [x] Product edit "Photos" section (drag-and-drop, file picker, clipboard paste, multi-select sequential upload, mark primary, reorder, alt text, delete confirmation) + product create queued upload
- [x] Verify `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`

### Chunk 3 — Serving, caching and display
- [x] Route handler `GET /img/[id]/[size]` (`thumb` | `full`) with published/admin auth gate, immutable cache headers, ETag/304, `X-Content-Type-Options: nosniff`
- [x] Shared `<ProductImage />` component with blur placeholder, explicit dimensions, lazy/eager loading, and brand-gradient letter avatar fallback
- [x] Integrate `<ProductImage />` into `/admin/products` list/mobile cards and edit gallery
- [x] Verify `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`

### Chunk 4 — Storage meter and verification
- [x] `/admin/storage` read-only meter (`pg_database_size`, limit, reserve, available, image count/bytes, >80% warning)
- [x] Orphan safety check function + test, security review, performance/SQL review
- [x] Update `README.md` and `PROGRESS.md`
- [x] Verify `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`

---

## Phase 4: Admin Productivity (Bulk Actions, Price Updates, Ordering, CSV Export)

### Chunk 1 — Selection and bulk actions on `/admin/products`
- [x] `withTransaction` (`neon-serverless` `Pool`) for atomic multi-row writes
- [x] Row checkboxes (desktop + mobile), page select-all, and "Select all N matching" (cap 500)
- [x] Sticky bulk action bar + confirmation modal for publish (never archived), unpublish, archive, restore, availability, move category/group, add/remove tag
- [x] URL-backed `Missing photo` and `Missing description` filters with counts
- [x] Verify `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`

### Chunk 2 — Bulk price update with preview and undo
- [x] Additive migration: `price_change_batches` + `batchId` on `price_history`
- [x] `/admin/products/prices` screen with scope, variant scope, change mode, rounding, mandatory preview table, and atomic apply
- [x] 7-day undo (skips variants edited since) + batch history list
- [x] Pure helpers with Vitest tests: `applyChange`, `roundTo`, undo eligibility
- [x] Verify `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`

### Chunk 3 — Drag-and-drop ordering
- [x] `@dnd-kit` drag-and-drop for categories/groups (same parent) and products in Reorder mode (filtered to one category/group)
- [x] Pure `reindex` helper with Vitest tests + atomic `sortOrder` update + keyboard up/down fallback + optimistic UI rollback
- [x] Verify `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`

### Chunk 4 — CSV export
- [x] `GET /admin/products/export` (admin only, respects filters, one row per variant, UTF-8 with BOM, dated filename)
- [x] CSV formula-injection protection helper with Vitest tests
- [x] Verify `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`

### Chunk 5 — Verification
- [x] Verify all bulk actions & export reject non-admin callers
- [x] SQL/N+1 & index review, update `README.md` and `PROGRESS.md`
- [x] Verify `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`

---

## Phase 5: Public Catalog (No Login)

### Chunk 1 — Public data layer, caching and revalidation
- [x] `src/lib/catalog/queries.ts`: cached (`"use cache"` + `cacheTag("catalog")`) `getPublicCatalog()` and `getProductBySlug(slug)` returning only published, non-archived products in non-archived categories, with zero admin-only fields or `bytea`
- [x] `revalidateCatalog()` helper (`updateTag("catalog")`) wired into all admin mutations:
  - `src/app/admin/categories/actions.ts`: `createCategoryAction`, `renameCategoryAction`, `moveCategoryAction`, `setCategoryArchivedAction`, `reorderCategoriesAction`
  - `src/app/admin/tags/actions.ts`: `createTagAction`, `updateTagAction`, `setTagArchivedAction`
  - `src/app/admin/products/actions.ts`: `toggleProductPublishAction`, `toggleProductAvailabilityAction`, `setProductArchivedAction`, `duplicateProductAction`, `reorderProductsInCategoryAction`
  - `src/app/admin/products/form-actions.ts`: `saveProductAction`
  - `src/app/admin/products/bulk-actions.ts`: `bulkProductAction`
  - `src/app/admin/products/price-actions.ts`: `applyBulkPriceUpdateAction`, `undoPriceBatchAction`
  - `src/app/admin/products/image-actions.ts`: `uploadProductImage`, `setPrimaryProductImageAction`, `reorderProductImagesAction`, `updateProductImageAltTextAction`, `deleteProductImageAction`
- [x] `SITE_URL` in `.env.example` and `README.md` + `src/lib/site-url.ts`
- [x] Temporary `src/config/business.ts` with name, tagline, area/city, and placeholder phone
- [x] Verify `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`

### Chunk 2 — Catalog page (`/catalog`, also linked from `/`)
- [x] Header + sticky search & category chips bar (scroll-spy + smooth scroll)
- [x] Category/group sections in admin order + interactive product cards (variant switcher, sold-out/seasonal states)
- [x] Debounced client search, responsive filters (bottom sheet mobile / side panel desktop), URL-synced state
- [x] Pure helpers with Vitest tests: `filterProducts`, `sortProducts`, `pickDisplayPrice`, URL query parse/serialize
- [x] Verify `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`

### Chunk 3 — Product detail page, sharing and SEO
- [x] `/catalog/[slug]` detail page (gallery, variant selector, food details, related products, filter-preserving back link, 404 for non-public)
- [x] Share button (Web Share API + copy link fallback + WhatsApp share link)
- [x] `generateMetadata` (OG/Twitter with absolute versioned primary image URL), JSON-LD Product, `sitemap.xml`, `robots.txt`, branded `not-found.tsx`
- [x] Verify `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`

### Chunk 4 — Performance, accessibility and verification
- [x] Thumbnail-only first view, explicit dimensions, reduced-motion CSS support
- [x] Keyboard navigation, focus trap in bottom sheet, Escape close, contrast check
- [x] Verified zero draft/archived leaks in public queries/HTML/JSON/images/sitemap & live admin revalidation
- [x] Update `README.md` and `PROGRESS.md`
- [x] Verify `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`

---

## Phase 6: Business Settings, Enquiry Basket (WhatsApp), QR Code, Printable Price List, Notice Banner

### Chunk 1 — Business settings (admin) and public wiring
- [x] Additive migration for `business_settings` (single row `"default"`, contact, address, opening hours `jsonb`, enquiry settings, notice banner, SEO)
- [x] `/admin/settings` screen with all sections, `zod` validation, Indian phone normalization, `https://` URL checks, and live banner/footer preview
- [x] Delete `src/config/business.ts`; wire cached `getPublicBusinessSettings()` (`"catalog"` tag) into header, footer, banner, metadata, JSON-LD, and sitemap
- [x] Public notice banner (session-dismissible) and public footer (contact chips, address, opening hours + Open/Closed badge, delivery areas)
- [x] Pure functions with Vitest tests: `normalizeIndianPhone`, `isOpenNow`, `isAnnouncementActive`
- [x] Verify `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`

### Chunk 2 — Enquiry basket and WhatsApp message
- [x] Browser-only basket (`localStorage` + in-memory fallback) with "Add" button and quantity stepper on cards & detail page
- [x] Floating basket button + responsive drawer/bottom sheet with reconciliation, approximate total, optional customer fields, and message preview
- [x] `https://wa.me/<whatsappNumber>?text=...` with 1,800-char length warning, Copy message & Call us fallbacks, and `acceptingEnquiries=false` handling
- [x] Pure functions with Vitest tests: `computeLine`, `formatINR`, `stepFor`, `reconcileBasket`, `buildWhatsAppMessage`
- [x] Verify `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`

### Chunk 3 — QR code and printable price list
- [x] `/admin/qr`: client-side QR for `SITE_URL/catalog` with brand colors, center logo, PNG/SVG download, and A4/A5 Print Poster view
- [x] `/catalog/price-list`: print-optimised catalog list with URL-synced sold-out & category filters and A4 print stylesheet
- [x] Verify `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`

### Chunk 4 — Verification
- [x] Verify zero customer data leaves browser except WhatsApp link & zero admin-only data on public pages
- [ ] Verify live settings revalidation (banner window & open/closed badge) and Lighthouse mobile audit (manual browser verification)
- [x] Update `README.md` and `PROGRESS.md`
- [x] Verify `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`

---

## Phase 7: Fixes, Options, Discounts, Home Page, Catalog UI, Dashboard, PWA and Release

### Chunk 1 — Login, form and title-icon fixes
- [x] `ALLOWED_ADMIN_EMAILS` (comma-separated, fallback to `ALLOWED_ADMIN_EMAIL`), `parseAllowedEmails()` + `isAllowed()` with Vitest tests, `email_verified` check, and `/auth/error` showing rejected email + account-switch instructions
- [x] Safe internal `returnTo` query param on edit/cancel/back in `/admin/products` with success toast
- [x] Clean `/admin/products/new` form state + `"Save"` and `"Save and add another"` actions (resets all fields, variants, tags, badge, category, pending photos; focuses name)
- [x] Default variant unit to `kg` everywhere (initial "Regular" row and newly added variant rows)
- [x] Fix browser tab icons (`src/app/icon.png`, `src/app/favicon.ico`, `src/app/apple-icon.png` from brand logo) and `<Page> | <business name>` titles from Settings
- [x] Verify `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`

### Chunk 2 — Product options (extra-price add-ons)
- [x] Additive migration: `product_options` (`per_unit` | `flat`, unique `(productId, lower(label))`)
- [x] Admin product form Options section + bulk action "Add option to selected products"
- [x] Public catalog card/detail option chips, basket line option IDs, reconciliation, WhatsApp line formatting, and Vitest tests
- [x] Verify `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`

### Chunk 3 — Discounts and offers
- [x] Additive migration: `discounts` and `discount_products`
- [x] Pure pricing rules in `src/lib/pricing.ts` + Vitest tests (`activeDiscountFor`, `effectivePrice`, rounding, clamping, specificity)
- [x] `/admin/discounts` list, create/edit form with mandatory preview table, bulk apply action, and product edit read-only discount list
- [x] Public display (client-side clock evaluation, 5-min cache safety net, offer ribbons, "On offer" filter, "Biggest discount" sort), basket/WhatsApp savings, and Vitest tests
- [x] Verify `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`

### Chunk 4 — Featured products and the home page
- [x] Additive migration: `products.isFeatured` and `products.featuredOrder`
- [x] Admin featured switch, star quick action, bulk feature/unfeature, and reorderable featured list
- [x] Public home page `/` with hero, Offers strip, Recommended for you, category tiles, How to order, contact block, and notice banner
- [x] Verify `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`

### Chunk 5 — Catalog UI improvements and footer
- [x] Design pass on `/catalog`, home cards, `/catalog/[slug]`, and multi-column public footer + before/after screenshots at 360, 768, 1440 px
- [x] Verify `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`

### Chunk 6 — Admin dashboard (`/admin`)
- [ ] Dashboard summary cards, recently edited products, recent price changes, storage usage, settings status, and quick actions
- [ ] Verify `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`

### Chunk 7 — PWA
- [ ] Web App Manifest, hand-written `public/sw.js` (stale-while-revalidate for catalog/images, never cache `/admin`/`/login`/`/api`), `/offline` page, install prompt, and offline basket behavior
- [ ] Verify `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`

### Chunk 8 — Final hardening and release
- [ ] Security review, Lighthouse mobile audit (>= 90 public pages), Settings JSON export, `pg_dump` backup/restore docs, README & final regression checklist
- [ ] Verify `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`
