# BULU-2: Stripe catalog + plans API — progress

- **Key:** BULU-2 · **Roadmap:** M1 · **Estimate:** 30m
- **Branch:** `feature/BULU-2-stripe-catalog` (from `Develop` at 78c5f0b, which includes the merged BULU-1; D-15)
- **Spec:** Approved 2026-12-06

## 2026-12-06: /story-start

- The command was invoked with the key only. The story text is the roadmap entry (see `ticket.md`).
- Lenses were applied proportionally: 022 skipped (not a bug); 021/023/024/025 condensed into the spec.
- **Stripe facts.** The Stripe CLI isn't installed, so `stripe docs` couldn't be used. The facts were checked via web fetch of the docs.stripe.com
  API reference (prices create/update/list, products create/update, manage-prices). Two facts were verified with read-only calls to
  the test account:
  - `prices.list` accepts `lookup_keys` + `expand: ['data.product']`;
  - more than 10 lookup keys is rejected (`Array lookup_keys exceeded maximum 10`).
  
  The SDK `stripe@23.2.0` defaults to API version `2026-11-18.endive`.
- **Questions and answers:**
  1. Where does plan copy live? → Stripe Products (`name`, `description`, `marketing_features`), served by `/api/plans` (**D-16**).
  2. How does the seed handle amount drift? → replace-and-archive with `transfer_lookup_key: true` (**D-17**).
  3. How do API errors behave? → 503 JSON for an incomplete catalog or Stripe failure, a stale cache when available, and a JSON 404 for
     unknown `/api/*` routes, which closes the BULU-1 observation (**D-18**).
- **Branching:** BULU-1 wasn't merged when the spec was drafted. The user merged it into `Develop` (verified local and origin) and then the branch was cut.
- **Rules updated for the new `scripts/` folder:** `CLAUDE.md` (layout table: `scripts/` may read the secret key and must refuse
  `sk_live_`; `src/shared` holds no copy or amounts) and `/story-check` (the secret-key location rule).

## Open questions

- U1: exact plan copy (descriptions, feature bullets). Proposed in the plan from `docs/architecture.md` § Catalog. The user can edit it any time,
  including in the Dashboard later.

## Next

`/story-plan BULU-2`
