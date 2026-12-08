# Digital Heroes — web-to-print platform (PRD Level 2)

Next.js 14 (App Router, TypeScript) · Tailwind · Supabase (Postgres, Auth, Storage, RLS) · Stripe (test mode, optional) · Resend email (optional).

## 1. Run locally
1. `npm install`
2. Create a **new** Supabase project. In its SQL Editor run, in order: `supabase/schema.sql`, `seed.sql`, `step3.sql`, `step4.sql`, `step5.sql`, `step7.sql`.
3. Authentication → Providers → Email: turn off "Confirm email" for easy testing.
4. Copy `.env.example` to `.env.local` and fill the Supabase values (Project Settings → API).
5. `npm run seed:demo` creates `admin@digitalheroes.test` and `customer@digitalheroes.test` (it prints the password) plus a demo order with proof v1 waiting.
6. `npm run dev` → http://localhost:3000. `npm test` runs the automated tests.

## 2. Deploy (new accounts, per PRD)
1. New GitHub repo; push this folder (`.env*` is git-ignored).
2. New Vercel account → import the repo → add every variable from `.env.example` in Project Settings → Environment Variables → Deploy.
3. Set `NEXT_PUBLIC_SITE_URL` to the Vercel URL and redeploy. In Supabase → Authentication → URL Configuration set the same Site URL.
4. Stripe (optional): add `STRIPE_SECRET_KEY` (test key). In Stripe → Developers → Webhooks add endpoint `https://<site>/api/stripe/webhook` for `checkout.session.completed`, copy its signing secret to `STRIPE_WEBHOOK_SECRET`. Without these, checkout saves the order as **payment pending** and never shows paid.
5. Email (optional): `RESEND_API_KEY`, `EMAIL_FROM`.
6. Long jobs (CSV merge) need a Vercel plan whose function limit fits the batch; keep batches small.

## 3. Architecture
- `lib/pricing.ts` — pure pricing engine (area × rate × material, minimum price, volume tiers, setup fee, GST-inclusive). Shared by calculator and server checkout, which re-prices from DB values.
- `lib/designer.ts` — geometry (print-area clamping), shrink-to-fit, and the SVG renderer used by **both** the browser preview and server print files.
- `lib/print.ts` — server PDF (pdf-lib) + PNG (sharp) with bleed and DPI; naming `DH-<order>_<product>_<date>_Output`.
- `lib/csv.ts` — CSV parser; one file pair per row using `{{column}}` placeholders.
- `supabase/*.sql` — schema, RLS, approval-gate trigger, storage policies. Tables: profiles, categories, products, configurations, orders, order_items, saved_designs, proof_versions, approvals, payments, production_jobs, notifications.
- Roles: visitor (browse/calculator), customer (own data via RLS), admin (`profiles.role='admin'`, checked server-side on every admin page/action). `production_jobs` and the `production` bucket are admin-only.
- Extensibility: new divisions = new `categories`/`products` rows (materials, tiers, print area, fitting rules are data); `profiles.org_id` and `orders.accounting_ref` reserve room for corporate accounts and Xero.

## 4. Decisions where the PRD is silent
INR, GST 18% inclusive; demo catalogue prices are invented; one product per division; bleed/DPI per product; fonts limited to Sans/Serif/Mono so preview = print; invoice is printed from the browser (Save as PDF), titled "payment pending" until Stripe confirms; revenue counts only payments confirmed paid.

## 5. Requirements checklist
| PRD area | Status |
|---|---|
| Six divisions, parameter-driven products, instant price, volume discounts | Implemented; pricing logic unit-tested |
| Cart, checkout, order capture | Implemented (needs live test) |
| Stripe / equivalent | Implemented via Checkout + signed webhook; needs your test keys; demo fallback never fakes paid |
| Designer: text/font/colour, logo, move/resize/rotate, print-area lock, live preview, save | Implemented; geometry unit-tested, UI needs browser test |
| Upload PDF/SVG/AI/PNG | Uploaded and stored privately; not rendered into the designer |
| Proof versions, approval log, change requests, approval gate | Implemented (DB trigger); needs live test |
| Print files: PDF+PNG, bleed, CSV merge, shrink-to-fit, naming, server-side | Implemented; PNG/PDF smoke-tested; admin flow needs live test |
| Customer dashboard (profile, orders, proofs, designs, reorder, invoices, notifications) | Implemented; needs live test |
| Admin (customers, products, orders, filters, stats, files, archive, pipeline) | Implemented; needs live test |
| Email notifications | Implemented via Resend when keys set |
| Xero | Data shape only; no API integration |

## 6. Testing
Automated (`npm test`): pricing, discount boundaries, print-area clamping incl. rotation, shrink-to-fit, tracking, CSV parsing, escaping, output naming — all pass. `tsc` passes. Manual script to run after deploy:
register → login → calculator (qty 99 vs 100) → design → save → add to cart → place order → admin: upload proof → customer: request changes → admin: upload v2 → customer: approve → admin: files unlocked → upload `samples/race-numbers.csv` → generate (5 pairs) → download → advance to completed → archive → customer: reorder, invoice. Also: a second customer must see none of the first customer's orders; check on a phone-width screen.

## 7. Known limitations
No Xero API; no custom fonts; PDF embeds a raster image; uploaded PDF/AI artwork is stored but not previewed; CSV merge capped at 200 rows; no admin "create product"; a failed order save can leave a partial order; no rate limiting beyond Supabase defaults.
