# Matangi Kitchen Hub Catalog

Product management and public catalog application for a home kitchen in Surat, built with Next.js (App Router, TypeScript), Tailwind CSS, Neon Postgres, Drizzle ORM, and Auth.js v5 (Google OAuth).

## Tech Stack

- **Framework:** Next.js 16 (App Router, TypeScript)
- **Styling:** Tailwind CSS v4 + Poppins (`next/font/google`)
- **Database:** Neon Postgres (`@neondatabase/serverless` `neon-http`) + Drizzle ORM & `drizzle-kit`
- **Auth:** Auth.js v5 (`next-auth@beta`) with `@auth/drizzle-adapter`, JWT sessions, Google provider only
- **Validation & UI:** `zod`, `lucide-react`, `sonner`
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
| `ALLOWED_ADMIN_EMAIL` | Yes | Single Google email address permitted to sign in to `/admin`. |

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

Admin routes (protected by Google OAuth + `ALLOWED_ADMIN_EMAIL`):
- `/admin` — Dashboard overview
- `/admin/categories` — Category & group tree management
- `/admin/tags` — Tag management
- `/admin/products` — Product catalog management, variants, and price history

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

## 7. Deploying to Vercel (Singapore `sin1`)

1. Push the repository to GitHub and import it into [Vercel](https://vercel.com) (Hobby tier).
2. **Function Region:** `vercel.json` sets `"regions": ["sin1"]` (Singapore) to match the Neon Singapore region and minimize database latency. You can also confirm this in **Vercel Project Settings → Functions → Function Region (`sin1`)**.
3. Add all 6 environment variables from the table above in **Vercel Project Settings → Environment Variables**.
4. Deploy. Once live, add your production domain to Google OAuth **Authorized JavaScript origins** and **Authorized redirect URIs** (`https://<your-domain>/api/auth/callback/google`).
5. Verify `https://<your-domain>/api/health` returns `{"status":"ok"}`.
