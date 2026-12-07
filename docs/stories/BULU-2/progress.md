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

## 2026-12-06: Live re-check after the fix deploy

- Fixes committed by the user (2445f5b). `main`, `Develop` and the story branch all point at 2445f5b, which is pushed.
- Live:
  - `/api/health` 200;
  - `/api/plans` 200 in 0.24s, **byte-identical** to local (the seeded catalog passes the D-19 product check);
  - `/api/nope` 404 JSON;
  - `/` 200 `text/html`.
- Not verifiable from the responses: a healthy catalog looks the same before and after the fix. The fly CLI isn't on this shell's PATH, so the
  deployed `auto_stop_machines = "off"` wasn't confirmed here.

## Next

`/story-pr BULU-2`.

## 2026-12-06: PR text

The story was already merged by fast-forward into `Develop` and `main` (2445f5b, pushed). This text is for the record and for an optional
retrospective PR. Only this file is left to commit.

### Commit message

```text
BULU-2: Record story check, code-review fixes and PR text

Adds the G2/G3 verification evidence, the /story-check result, the code-review
fix log and the live re-check after the fix deploy.
```

### PR title

`BULU-2: Stripe catalog seed and /api/plans`

### PR description

```markdown
## Summary
Bulu's 3 plans × monthly/annual now live in Stripe and are served by `GET /api/plans`. One idempotent command creates the catalog
in any test account. Plan copy is edited in the Stripe Dashboard and shows on the site within 5 minutes, with no deploy.

## Changes
- **Shared** (`src/shared/plans.ts`): plan ids and display order, intervals, `lookupKey()`, `productId()`, response types. No copy and no amounts (D-16).
- **Seed** (`scripts/`):
  - `npm run seed` refuses non-test keys before any Stripe call.
  - A pure `reconcile()` diffs the catalog against Stripe. It creates, updates copy, replaces and archives a Price whose amount changed (D-17), or reports "unchanged".
  - It prints a 9-row result table.
- **Server** (`src/server/`):
  - Stripe client pinned to `2026-11-18.endive`, with a 10s timeout and 1 retry.
  - `GET /api/plans`: one `prices.list` by lookup key with the product expanded, a 5-min TTL cache, a shared in-flight fetch, and the stale catalog on
    failure (30s retry backoff), otherwise a 503 JSON.
  - Each Price must belong to its plan's Product (D-19).
  - JSON 404 for unknown `/api/*` routes, and a JSON error handler (D-18).
- **Tooling:** `vitest` (dev dep), `npm test`, `tsconfig.scripts.json` in `npm run typecheck`. `fly.toml`: always-on Machine (`auto_stop_machines = "off"`), corrected key comment.
- **Docs:** D-16–D-19, README (`npm run seed`, env vars), `CLAUDE.md` layout (`scripts/`), story spec/plan/progress.

## Decisions
- D-16: plan copy lives in Stripe Products, and the repo keeps only identifiers.
- D-17: amount changes use replace-and-archive with `transfer_lookup_key`.
- D-18: `{error:{code,message}}` JSON errors. 503 / stale cache for the catalog, with a bounded wait on Stripe (amended after code review).
- D-19: a plan's Prices must belong to its own Product (from code review).

## How to test
- `.env` with `STRIPE_SECRET_KEY=sk_test_...` (a test-mode key), then `npm install`
- `npm run seed` → 9 rows created. Run it again → 9 rows unchanged
- `npm run dev`, then `curl localhost:4242/api/plans` → 3 plans in basic/standard/premium order, amounts in cents, no `price_`/`prod_` ids
- `curl localhost:4242/api/nope` → 404 JSON
- `STRIPE_SECRET_KEY=sk_live_x npm run seed` → refuses and exits 1
- `npm run typecheck && npm test && npm run build` → 26 tests pass
- Live: `curl https://bulu-demo.fly.dev/api/plans`

## Acceptance criteria
- [x] AC-1 Seed creates 3 Products + 6 Prices: verified by a unit test (empty → 9 creates) and a read-only check of the account (3 products, 2 prices each)
- [x] AC-2 Second run changes nothing: verified by a unit test and a dry-run `reconcile()` against the live account (9/9 unchanged)
- [x] AC-3 Drift reconciled: verified by unit tests (amount → replace, copy → update) and a review of the apply step (no live drift run, so no archived Prices pile up)
- [x] AC-4 Live-key guard: verified by unit tests and an `sk_live_fake` run that exited 1 with no Stripe call
- [x] AC-5 Plans API shape and values: verified by mapper tests and a field-by-field comparison with `prices.list` (0 mismatches)
- [x] AC-6 Dashboard edits flow through: verified by the TTL expiry unit test (the U4 Dashboard rehearsal is optional)
- [x] AC-7 Explicit errors: verified by cache tests (stale, backoff, shared fetch, no cache → throws), a 503 with an invalid key, and a JSON 404 locally and live
- [x] AC-8 Live matches local: verified because live `/api/plans` is byte-identical to local, before and after the fix deploy

## Screenshots
No UI changes (pricing UI is BULU-3).
```

### Note material

- **Built:** Stripe is the single source of truth for both price and plan copy. A one-command idempotent seed recreates the catalog in any test
  account, and Dashboard edits reach the site without a deploy.
- **Judgment calls:**
  - Prices are found by lookup key and never sent to the client.
  - Amount changes are reconciled by replace-and-archive, not by failing.
  - A stale catalog is preferred over an error.
  - After code review, the API refuses a Price that isn't on its own plan's Product, so the page can never show one plan and bill another.
- **AI use:**
  - The spec and plan were made with `/story-start` and `/story-plan` (problem-framing, assumption, context and quality-attribute lenses; Stripe facts checked against
    docs.stripe.com plus read-only API probes).
  - `plinth-tech-lead` → `plinth-no-java` implemented G1 test-first. The main session re-ran every check and verified live against Stripe.
  - `/code-review` found 8 issues. The user accepted 5 and deferred 2 (an orphaned Price on a failed archive; the malformed-JSON 400 moves to BULU-4).
    One was the user's to do (push `main`).
  - The user ran the seed against the account by hand, not the agent.
