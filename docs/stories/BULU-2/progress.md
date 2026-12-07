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

## 2026-12-06: /story-plan

- No `design.md` (decisions D-16–D-18 were made in the spec). No slicing. New dev dependency: `vitest`, approved by the user with the plan.
- The plan was approved by the user in chat and committed (a31bfa2). The status line was set after G1 so the tree stayed clean.

## 2026-12-06: /implement-spec G1 (T1–T9)

`plinth-tech-lead` handed the work to `plinth-no-java` serially.
- **Skills applied:** `053-design-simple-rules`, `054-design-tdd` (tests written first), `stripe:stripe-best-practices`.
- **Main-session check:** re-ran `npm run typecheck` (client, server and scripts), `npm test` (**23/23**: guard 8, reconcile 5, catalog 10)
  and `npm run build` (`dist/server` = catalog/index/stripe, no tests). All pass. Every changed file was read.
- **Smoke test** (agent, `STRIPE_SECRET_KEY=sk_test_invalid`):
  - `/api/health` 200;
  - `/api/plans` 503 `catalog_unavailable`;
  - `/api/nope` 404 `not_found`.
  
  `sk_live_fake` makes the seed exit 1 before any Stripe call.
- **SDK facts confirmed** (`stripe@23.2.0` types):
  - `marketing_features` param is `{ name }` (A5 holds);
  - `apiVersion`/`appInfo` options;
  - `transfer_lookup_key` exists on prices.create.
- **Deviations accepted:**
  - `scripts/seed/guard.ts` was split out so it can be tested;
  - `tsconfig.server.json` excludes `*.test.ts` from the build;
  - the seed imports `createStripeClient` from the server, so the API version is pinned once;
  - extra shared constants (`STRIPE_INTERVAL`, `CURRENCY`, `LOOKUP_KEYS`, `ApiError`).
- **Known limits, noted for later:**
  - the Stripe SDK's default timeout (80s + 1 retry) on a cache miss during a Stripe outage. Proposed to the user;
  - malformed JSON bodies to `/api` get a 500, not a 400. This matters only once BULU-4 adds a POST route;
  - the mapper doesn't check that both prices of a plan point to the same product.

## 2026-12-06: G2 (user)

- U1 (copy reviewed, `npm run seed`) and U2 (second run) were reported done by the user. The seed output wasn't pasted, but the G3 read-only check
  below confirms the resulting catalog. U3: G1 committed (3e4b024), then `fly deploy`.

## 2026-12-06: G3 (T10 verification)

Run inline in the main session. The Stripe calls were read-only. The temp verification script was deleted afterwards.

| Check | AC | Result |
|---|---|---|
| (a) local `/api/plans` vs read-only `prices.list` (6 lookup keys, expanded product): amount, currency, name, description, features | AC-5 | 6 prices, all active, products active, **0 mismatches**. Order basic/standard/premium, `recommended` only on standard, no `price_`/`prod_` ids |
| (b) local `GET /api/nope` | AC-7 | 404 `{"error":{"code":"not_found",…}}` |
| (c) `STRIPE_SECRET_KEY=sk_test_invalid` on :4343 | AC-7 | `/api/plans` 503 `catalog_unavailable`; `/api/health` 200 |
| (d) `STRIPE_SECRET_KEY=sk_live_fake npx tsx scripts/seed.ts` | AC-4 | "Refusing to seed: … test-mode key", exit 1, no Stripe call |
| (e) live `https://bulu-demo.fly.dev/api/plans` | AC-8 | 200, **byte-identical** to local; live `/api/nope` 404 JSON; live `/api/health` 200 |

AC-6 still rests on the TTL unit test. U4 (Dashboard edit rehearsal) is optional.

## 2026-12-06: /story-check

- **Scope:** BULU-2 had already been fast-forwarded into `Develop` (pushed) and local `main` (7 commits ahead of `origin/main`, not
  pushed), so the check diffed `78c5f0b..HEAD`. All planned files are present. The out-of-checklist changes (`CLAUDE.md`,
  `.claude/commands/story-check.md`, `docs/decisions.md`, `scripts/seed/guard.ts`, `tsconfig.server.json`) are the ones recorded above.
  No accidental files are tracked. `src/client` is unchanged.
- **Mechanical:** typecheck (client/server/scripts), `npm test` 23/23 and `npm run build` all pass. `dist/server` holds no tests.
  The secret-scan hits are placeholders or test fixtures only. `STRIPE_SECRET_KEY` is read only in
  `src/server/stripe.ts` and `scripts/seed.ts`. The only new `console.log` is the seed's result table. There are no TODOs.
- **Read-only dry run:** the seed's own `reconcile()` was run against the live test account and nothing was applied. **9/9 unchanged** (AC-1, AC-2).
  3/3 products are active with `metadata.app=bulu`, and each product has exactly 2 prices, so no stray archived Prices exist.
- **UI:** none in this story (BULU-3), so there was no browser walk.
- **Issues raised:**
  1. A cold cache plus a Stripe outage waits about 80s (×2) before the 503.
  2. AC-6 is backed only by the unit test (optional U4).
  3. Push `main` per D-15.
  
  The known limits above are deferred.

## 2026-12-06: /code-review fixes

`/code-review` returned 8 findings. The user approved 1, 2, 4, 6 and 7. They were applied in the main session on `feature/BULU-2-stripe-catalog`.
- **(1) Outage hang.**
  - The Stripe client sets `timeout: 10_000` and `maxNetworkRetries: 1`.
  - `createCatalog` shares one in-flight fetch between concurrent callers and keeps serving the stale catalog for `retryAfterMs` (30s)
    after a failed refresh. This was added to D-18 as an amendment.
- **(2) Product ownership.** A Price counts only if its expanded Product is `productId(plan)`. `productId` moved from `scripts/catalog.ts`
  to `src/shared/plans.ts`. **D-19** was added.
- **(4)** The seed's `productParams` now carries `metadata: { app: 'bulu' }` on update too.
- **(6, 7)** `fly.toml`: the publishable-key comment was corrected, and `auto_stop_machines = "off"` now matches D-14. This takes effect on the next deploy.
- **Deferred:**
  - (3) an orphaned active Price if the archive step fails. This goes under "with more time";
  - (5) a malformed-JSON 400, which moves to BULU-4.
- **Verification:**
  - typecheck and build pass;
  - `npm test` **26/26**, with 3 new tests: product mismatch → incomplete, retry backoff, shared in-flight fetch;
  - local `/api/plans` with the product check is byte-identical to the previous live response, so the seeded catalog passes the check.

## Next

User: commit, merge to `Develop`/`main`, `fly deploy`. Then re-check live, and `/story-pr BULU-2`.
