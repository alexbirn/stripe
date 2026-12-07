# BULU-2: Stripe catalog + plans API — Functional Specification

Status: Approved (2026-12-06)
Date: 2026-12-06 · Estimate: 30m · Roadmap: M1 · Decisions: D-5, D-7, D-9 (+ new D-16–D-18 below)

## Summary

Define Bulu's 3 plans × monthly/annual in Stripe with a reproducible, idempotent seed script, and serve them from
`GET /api/plans`, so the UI (BULU-3) and checkout (BULU-4) have one source of truth for money **and** for what each plan
includes. Stripe holds everything the customer sees about a plan (D-16). The repo keeps only identifiers and display order.

## User story

As **Bulu (the business)**, I want my plans and prices defined once in Stripe and served by my API, so that what customers
see always matches what they're charged, I can change plan copy from the Dashboard without a deploy, and anyone can
recreate the catalog in their own test account with one command.

## Framing (021)

- **Problem:** the brief's flow starts with "a customer can pick a plan", which requires monthly and annual options. Nothing
  defines those plans yet, and the test account has 0 products (checked 2026-12-06).
- **Current state:** the Express server has `/api/health` only. No Stripe client module. `stripe@23.2.0` is installed.
- **Desired state:** one command creates or reconciles the catalog. The API returns the 3 plans with live amounts and copy. Errors
  are explicit JSON, and a broken catalog never shows up as a half-rendered pricing page.
- **Stakeholders:** customers (see accurate prices), the business in the demo meeting (edits plans in the Dashboard),
  reviewers (run the demo on their own keys), BULU-3 and BULU-4 (consume the API).
- **Success:** the ACs below pass locally and on https://bulu-demo.fly.dev.

## Assumptions & unknowns (023)

| # | Item | Type | Impact if wrong | Confidence | Validation |
|---|---|---|---|---|---|
| A1 | `prices.list` accepts `lookup_keys` (≤ 10) together with `expand: ['data.product']` | Assumption | High | **Verified** 2026-12-06 (read-only probe: accepted; 11 keys rejected) | done |
| A2 | `transfer_lookup_key: true` atomically moves a lookup key to a new Price | Assumption | Medium | High (API reference) | AC-3 |
| A3 | Price `unit_amount`/`currency`/`recurring` are immutable; product `name`/`description`/`marketing_features`/`metadata` are updatable | Assumption | Medium | High (API reference) | AC-2/AC-3 |
| A4 | Custom Product ids (`bulu_basic`, …) are allowed and unique per account | Assumption | Low | High (API reference) | AC-1 |
| A5 | `marketing_features` items take the shape `{ name }` (≤ 15 per product) | Assumption | Low | Medium (field list collapsed in the fetched docs) | Typecheck against `stripe@23.2.0` types during implementation |
| A6 | Local and fly use the same Stripe test account, so seeding once locally serves both | Assumption | Low | High (same keys, BULU-1) | AC-7 |
| U1 | Exact catalog copy (descriptions, feature bullets) | Unknown | Low | — | Proposed in the plan from `docs/architecture.md` § Catalog. The user edits freely |

Sources:
- docs.stripe.com/api/prices/create, /api/prices/update, /api/prices/list, /api/products/create, /api/products/update,
  and /products-prices/manage-prices (read 2026-12-06).
- SDK `stripe@23.2.0` defaults to API version `2026-11-18.endive`.

## Context (024)

- **Systems:** the seed script (local CLI, secret key from `.env`), the Express server (`/api/plans`), the Stripe test account
  (Products, Prices), the Stripe Dashboard (where the business edits copy), and the React client (consumes it in BULU-3).
- **Flows:**
  1. `catalog definition → seed → Stripe`.
  2. `Stripe → server (5-min cache) → GET /api/plans → client`.
  3. `Dashboard edit → Stripe → (after cache expiry) → /api/plans`.
- **Ownership:** the candidate owns all of it. Stripe is an external dependency (availability, API versions).

## Quality attributes (025), prioritized

1. **Correctness of money:** displayed amounts come from Stripe Prices by lookup key, never from client-side constants.
2. **Security:**
   - The secret key is read only in `src/server/` and the seed script.
   - The seed refuses `sk_live_` keys.
   - The API response exposes no Price IDs, Stripe internals or secrets. The client never needs a Price ID, because BULU-4 resolves it server-side.
3. **Reproducibility / idempotency:** a second run with no catalog change touches nothing and says so.
4. **Resilience and demo polish:**
   - a missing price or a Stripe outage gives an explicit JSON error, not a partial catalog;
   - a stale cache is preferred over an error;
   - unknown `/api/*` routes return JSON 404s.
5. **Changeability:** Dashboard edits to copy show up without a deploy (≤ 5 min cache).

## Acceptance criteria (058)

- **AC-1: Seed creates the catalog.**
  *Given* a Stripe test account without Bulu products, *when* `npm run seed` runs, *then*:
  - Stripe has 3 active Products `bulu_basic`, `bulu_standard` and `bulu_premium`, each with a name, a description and its feature list;
  - Stripe has 6 active recurring USD Prices with lookup keys `bulu_<plan>_monthly` (interval `month`) and `bulu_<plan>_annual`
    (interval `year`), each with the catalog amount;
  - the script prints what it created.
- **AC-2: Seed is idempotent.**
  *Given* the catalog already matches Stripe, *when* `npm run seed` runs again, *then* no Product or Price is created or updated,
  *and* the output reports all 9 objects as unchanged.
- **AC-3: Seed reconciles drift.**
  - *Given* the catalog amount for one lookup key differs from its Stripe Price, *when* `npm run seed` runs, *then* a new Price with
    the new amount holds that lookup key, the old Price is archived (inactive), and the other 5 Prices are untouched.
  - *Given* a Product's copy differs from the catalog, *when* the seed runs, *then* that Product is updated to match.
- **AC-4: Live-mode guard.**
  *Given* `STRIPE_SECRET_KEY` is a live key (`sk_live_…`), *when* `npm run seed` runs, *then* it exits non-zero before calling Stripe.
- **AC-5: Plans API.**
  *Given* the seeded catalog, *when* `GET /api/plans` is requested, *then* it returns 200 JSON with exactly 3 plans in display order.
  - Each plan has an `id`, a `name`, a `description`, `features`, a `recommended` flag, and `monthly` and `annual` prices.
  - Each price is an amount in cents plus a currency, and equals the Stripe Price for that lookup key.
  - The response contains no Price IDs or other Stripe object IDs.
- **AC-6: Dashboard edits flow through.**
  *Given* a Product's description or features are edited in the Stripe Dashboard, *when* `/api/plans` is requested after the
  cache expires (≤ 5 minutes), *then* the response shows the edited copy, with no deploy.
- **AC-7: Errors are explicit.**
  - *Given* Stripe is unreachable, or any of the 6 lookup keys has no active Price:
    - *when* `/api/plans` is requested with no cached catalog, *then* it returns 503 `{ "error": { "code", "message" } }`;
    - *when* a previously cached catalog exists, *then* it returns that catalog with 200.
    - The failure is logged server-side without secrets.
  - *Given* any unknown `/api/*` path, *when* it is requested, *then* the response is 404 JSON `{ "error": { "code": "not_found", … } }`.
- **AC-8: Live.**
  *Given* the deploy, *when* `https://bulu-demo.fly.dev/api/plans` is requested, *then* it returns the same 3 plans and 6 amounts as locally.

## Out of scope

- Any UI (BULU-3). Formatting amounts as currency and calculating the annual saving are client concerns there.
- Creating Checkout Sessions or resolving a plan to a Price ID for checkout (BULU-4).
- Archiving Products or Prices that are removed from the catalog. Removal isn't a use case for the demo, so the seed only creates and reconciles.
- Stripe Tax (`tax_behavior` stays unspecified), multi-currency or Adaptive Pricing (D-7), trials (D-8).
- Webhooks for catalog changes (D-10). The cache TTL is the freshness mechanism.

## Open questions

- None blocking. U1 (exact copy) is proposed in the plan and editable by the user at any time, including later in the Dashboard.

## Decisions (to append to `docs/decisions.md` on approval)

- **D-16: Plan copy lives in Stripe Products.** The seed writes name, description and `marketing_features`, and `/api/plans` reads them
  from Stripe. The repo's shared module holds only plan ids, lookup keys, display order and the `recommended` flag. The
  seed's catalog definition (amounts and copy) is seed-only input and is never bundled into the client.
  - **Why:** Stripe is the system of record (D-5), and "edit a plan in the Dashboard and the site updates with no deploy" is
    a demo point alongside D-7.
  - **Rejected:** copy in `src/shared/plans.ts`, which would let the Dashboard and the site disagree.
- **D-17: The seed reconciles price changes by replace-and-archive.** It creates a new Price with `transfer_lookup_key: true`
  and archives the old one. This is Stripe's documented approach, since amounts are immutable. Existing subscriptions keep
  their price. **Rejected:** failing on drift.
- **D-18: API errors are a JSON `{error:{code,message}}` shape.**
  - `/api/plans` returns 503 when the catalog is incomplete or Stripe fails, and prefers a stale cache when one exists.
  - Unknown `/api/*` routes return a JSON 404.
  - **Why:** never render a plan without a real price. Errors are machine-readable for the client.
