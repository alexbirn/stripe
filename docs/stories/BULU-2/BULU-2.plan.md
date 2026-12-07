# BULU-2: Stripe catalog + plans API — Implementation Plan
Status: Approved (2026-12-06)
Execution tracking: this plan (no OpenSpec)

## Source & derivation
- `ticket.md`: the roadmap entry. `spec.md` (Approved 2026-12-06) is the authority for behaviour, AC-1…AC-8. No `design.md`: the story's
  decisions are D-16 (copy in Stripe), D-17 (replace-and-archive), D-18 (JSON errors), with D-5/D-7/D-9 as background.
- Stripe facts:
  - **Docs** (docs.stripe.com, read 2026-12-06):
    - lookup keys ≤ 200 chars;
    - `transfer_lookup_key` on create and update;
    - Price `unit_amount`/`currency`/`recurring` are immutable;
    - Product custom `id`, `marketing_features` (≤ 15), copy updatable;
    - `prices.list` returns active prices by default.
  - **Probed:** `prices.list` with `lookup_keys` (max 10) + `expand: ['data.product']` works.
  - **SDK:** `stripe@23.2.0`, API version `2026-11-18.endive`.
- Open questions: U1 copy. The proposal below is editable in `scripts/catalog.ts` now or in the Dashboard later.

## Requirements summary
AC-1 seed creates 3 Products + 6 Prices · AC-2 a second run changes nothing · AC-3 amount drift → replace-and-archive; copy drift → update ·
AC-4 refuses live keys · AC-5 `/api/plans` shape, order, cents, no Stripe IDs · AC-6 Dashboard edits appear after ≤ 5 min ·
AC-7 503 JSON / stale cache / JSON 404 · AC-8 live matches local.

## Approach

**Shared (`src/shared/plans.ts`):** no copy and no amounts (D-16). It holds:
- `PLAN_IDS = ['basic','standard','premium']` (display order);
- `INTERVALS = ['monthly','annual']` mapped to Stripe `month`/`year`;
- `lookupKey(plan, interval)` → `bulu_<plan>_<interval>`;
- `RECOMMENDED_PLAN = 'standard'`;
- the response types, `PlansResponse = { plans: Plan[] }` with
  `Plan = { id, name, description, features: string[], recommended, prices: { monthly: Money, annual: Money } }` and
  `Money = { amount: number /* cents */, currency: 'usd' }`.

**Seed:**
- **`scripts/catalog.ts`:** seed-only input, never imported by `src/client`. Per plan: Product id `bulu_<plan>`, `name`,
  `description`, `features`, and amounts per interval in cents. Proposed copy (U1):

  | Plan | Product name | Description | Features | Monthly / Annual |
  |---|---|---|---|---|
  | basic | Bulu Basic | The full Bulu library, with ads. | Full on-demand library · Ad-supported · 1 screen at a time · HD streaming | 899 / 8999 |
  | standard | Bulu Standard | Everything in Basic, without the ads. | Full on-demand library · No ads · 2 screens at a time · Full HD streaming | 1499 / 14999 |
  | premium | Bulu Premium | The best of Bulu: 4K, more screens and downloads. | No ads · 4 screens at a time · 4K Ultra HD + HDR · Downloads to watch offline | 1999 / 19999 |

- **`scripts/seed/reconcile.ts`:** a pure function `reconcile(catalog, existingProducts, existingPrices) → Action[]`. It has no I/O, so it's unit-testable.
  - Product: `create` if missing, `update` if `name`/`description`/feature names/`active` differ, else `unchanged`.
  - Price: `create` if no active Price holds the lookup key. `replace` if `unit_amount`, `currency`, `recurring.interval` or `product` differ
    (D-17), else `unchanged`.
- **`scripts/seed.ts`:**
  1. **Guard (AC-4):** the key must start with `sk_test_` or `rk_test_`, otherwise exit 1 before any Stripe call. The key value is never printed.
  2. **Read:** `products.retrieve` per id (treating `resource_missing` as absent), plus one
     `prices.list({ lookup_keys: all 6, active: true, limit: 10 })`.
  3. **Reconcile and apply.** `replace` creates the new Price with `transfer_lookup_key: true`, then sets `prices.update(old, { active: false })`.
     New Prices also use `transfer_lookup_key: true`, so a key held by an archived Price moves cleanly.
  4. **Print** a 9-row table: object, action (created / updated / replaced / unchanged), details.

  Products get `metadata: { app: 'bulu' }`. `tax_behavior` stays unspecified (out of scope).

**Server:**
- **`src/server/stripe.ts`:** creates the client lazily with an explicit `apiVersion: '2026-11-18.endive'` and appInfo `{ name: 'bulu-demo' }`.
  A missing key throws a typed config error, which `/api/plans` turns into a 503. `/api/health` keeps working without a key.
- **`src/server/catalog.ts`:**
  - **Pure mapper `toPlansResponse(prices)`:** requires all 6 keys active, USD, the right interval, and an active expanded product. Otherwise it throws
    `CatalogIncompleteError` naming the missing keys. It outputs plans in `PLAN_IDS` order with copy from the product, including
    `marketing_features[].name`. It emits no ids.
  - **`createCatalog({ fetchPrices, ttlMs = 5 min, now })`:** returns `get()` with a TTL cache. On a fetch or mapping error it returns the stale value if one
    exists (logging a warning without secrets), else throws.
  - **Live fetcher:** one `prices.list({ lookup_keys, active: true, expand: ['data.product'], limit: 10 })`.
- **`src/server/index.ts`:**
  - `GET /api/plans` returns 200 with the response, or 503 `{ error: { code: 'catalog_unavailable', message } }`.
  - `app.use('/api', …)` returns a 404 JSON `{ error: { code: 'not_found', message } }`. It's registered before the static/SPA fallback.
  - A final JSON error handler for `/api`.

**Tooling:**
- **New dev dependency:** `vitest`. It tests the reconcile and mapper logic without mutating Stripe; the architecture already plans it for BULU-4.
- **`package.json`:** `"seed": "tsx --env-file-if-exists=.env scripts/seed.ts"`, `"test": "vitest run"`.
- **`tsconfig.scripts.json`** (noEmit, includes `scripts`, `src/shared`) is added to `npm run typecheck`. Scripts aren't part of the production
  build or the Docker image's runtime.

**Risks:**
- A5 (`marketing_features` shape): check it against the SDK types.
- The `transfer_lookup_key` + archive sequence isn't atomic across two calls. If the archive fails, the old Price stays active but no longer
  holds the key. That's harmless, the next run reports it, and the seed logs it.
- AC-6 depends on a 5-minute TTL. A server restart also refreshes it.

## Execution instructions
- Workspace: `C:\Users\ajbir\PersonalProjects\stripe`, branch `feature/BULU-2-stripe-catalog`. It must be clean before `/implement-spec`.
- Stack: Vite + React + TS (`src/client`), Express + TS (`src/server`), shared (`src/shared`), local scripts (`scripts/`). npm only.
- Implementation agent: `plinth-no-java`. Never commit. Stripe test mode only.
- **Never read or print `.env`.** The agent does **not** run `npm run seed` against the account; the user does that in G2.
  Read-only Stripe calls for verification (G3) are fine.
- Verify with: `npm run typecheck` · `npm test` · `npm run build` · curl `/api/plans` locally and live.

## Task list
| ID | Group | Task | Depends on | Parallel | Owned files | Acceptance (AC-n) | Verify | Agent |
|----|-------|------|------------|----------|-------------|-------------------|--------|-------|
| T1 | G1 | Shared plan ids, intervals, `lookupKey`, `RECOMMENDED_PLAN`, response types | — | — | `src/shared/plans.ts` | AC-1, AC-5 | typecheck | plinth-no-java |
| T2 | G1 | Seed catalog with the proposed copy and amounts | T1 | — | `scripts/catalog.ts` | AC-1 | typecheck | plinth-no-java |
| T3 | G1 | Pure `reconcile` and seed runner with live-key guard, apply step and result table | T1, T2 | — | `scripts/seed/reconcile.ts`, `scripts/seed.ts` | AC-1, AC-2, AC-3, AC-4 | typecheck; T5 tests | plinth-no-java |
| T4 | G1 | Tooling: `vitest` dev dep, `seed`/`test` scripts, `tsconfig.scripts.json` in `typecheck`; README: add `npm run seed` to "Run locally" | — | — | `package.json`, `package-lock.json`, `tsconfig.scripts.json`, `README.md` | AC-1–AC-4 (enables) | `npm run typecheck`, `npm test` | plinth-no-java |
| T5 | G1 | Tests: reconcile (empty → 9 creates; matching → 9 unchanged; amount drift → 1 replace; copy drift → 1 update; inactive product → update); guard (`sk_live_`/missing → refuse, `sk_test_` → allow) | T3, T4 | — | `scripts/seed/*.test.ts` | AC-1–AC-4 | `npm test` | plinth-no-java |
| T6 | G1 | Stripe client module, version pinned, lazy, typed config error | T4 | — | `src/server/stripe.ts` | AC-5, AC-7 | typecheck | plinth-no-java |
| T7 | G1 | Catalog: `toPlansResponse` + `createCatalog` TTL/stale cache + live fetcher | T1, T6 | — | `src/server/catalog.ts` | AC-5, AC-6, AC-7 | T9 tests | plinth-no-java |
| T8 | G1 | Routes: `GET /api/plans` (200/503), JSON 404 for `/api/*`, JSON error handler | T7 | — | `src/server/index.ts` | AC-5, AC-7 | typecheck; G3 curl | plinth-no-java |
| T9 | G1 | Tests: mapper (order, cents, recommended flag, no `price_`/`prod_` ids in JSON, missing key → error, wrong interval → error); cache (fresh hit, TTL expiry refetch, fetch error + stale → stale, error + no cache → throws) | T7, T4 | — | `src/server/*.test.ts` | AC-5, AC-6, AC-7 | `npm test` | plinth-no-java |
| U1 | G2 | Review or edit the copy in `scripts/catalog.ts`, then run `npm run seed` and keep the output | G1 | — | none | AC-1 | 9 rows created | user (manual) |
| U2 | G2 | Run `npm run seed` again | U1 | — | none | AC-2 | 9 rows unchanged | user (manual) |
| U3 | G2 | Commit G1, then `fly deploy` | U2 | — | none | AC-8 | deploy succeeds | user (manual) |
| T10 | G3 | Verification: (a) `npm run dev`, then `curl :4242/api/plans` and compare every amount and copy field with a read-only `prices.list` (lookup keys, expand product); (b) `curl :4242/api/nope` → 404 JSON; (c) start the server with `STRIPE_SECRET_KEY=sk_test_invalid` on another port, then `/api/plans` → 503 JSON and `/api/health` → 200; (d) `STRIPE_SECRET_KEY=sk_live_fake npm run seed` → exits 1 with no Stripe call; (e) `curl https://bulu-demo.fly.dev/api/plans` equals local; live `/api/nope` → 404 JSON | U3 | — | none | AC-4, AC-5, AC-7, AC-8 | evidence table for progress.md | plinth-no-java |
| U4 | G3 | (Optional, demo rehearsal) In the Dashboard, edit one feature on Bulu Premium. After ≤ 5 min (or a dev-server restart), `/api/plans` shows it. Revert it, or re-run `npm run seed` to restore the catalog copy | T10 | — | none | AC-6 | the edited text appears | user (manual) |

AC coverage: AC-1 (T1–T5, U1) · AC-2 (T3, T5, U2) · AC-3 (T3, T5) · AC-4 (T3, T5, T10d) · AC-5 (T1, T7–T9, T10a) · AC-6 (T7, T9, U4) ·
AC-7 (T6–T9, T10b–c) · AC-8 (U3, T10e). **No AC is uncovered.**
- AC-3 is verified through the pure `reconcile` tests plus the apply step's code review, not a live drift run. A live run would leave archived
  Prices in the account.
- AC-6 is shown by the TTL unit test plus the optional U4 rehearsal.

## File checklist
- New: `src/shared/plans.ts`, `scripts/catalog.ts`, `scripts/seed.ts`, `scripts/seed/reconcile.ts`, `scripts/seed/*.test.ts`,
  `src/server/stripe.ts`, `src/server/catalog.ts`, `src/server/*.test.ts`, `tsconfig.scripts.json`
- Modified: `src/server/index.ts`, `package.json`, `package-lock.json`, `README.md` (add `npm run seed` to "Run locally" and the env-var list)
- **Not** modified: `src/client/**`, Dockerfile, fly.toml, vite.config.ts

## Verification
- **G1:** `npm run typecheck` (client, server, scripts), `npm test` (all T5/T9 tests), `npm run build`.
- **G2:** the seed output for both runs, pasted into `progress.md`.
- **G3:** the T10 evidence table. Then `/story-check BULU-2` and `/story-pr BULU-2`.

## Notes / risks / future slices
- **Excluded from the build:** the Dockerfile runs `npm run build`, which doesn't compile `scripts/`. The runtime image has no seed code.
  `vitest` is a dev dep, so it isn't in the runtime image.
- **Product deletion/archival** for plans removed from the catalog is out of scope (spec).
- **BULU-4** reuses `src/shared/plans.ts` (`lookupKey`, `PLAN_IDS`, `INTERVALS`) to validate checkout input, and `src/server/stripe.ts` for the client.
