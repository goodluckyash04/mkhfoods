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
