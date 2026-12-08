# BULU-5: Verified success page — Implementation Plan
Status: Approved (2026-12-07)
Execution tracking: this plan (no OpenSpec)

## Source & derivation
- `ticket.md`: the roadmap entry. `spec.md` (Approved 2026-12-07) is the authority for behavior, AC-1…AC-10.
- No `design.md`. There's no new dependency or architectural choice: the route is already in `docs/architecture.md`, and D-27/D-28 set the rules.
  Background: D-5, D-10, D-11, D-16, D-18, D-25.
- **Open questions settled 2026-12-07** by a read-only retrieve of the completed BULU-4 test session (`stripe@23.2.0`, `2026-11-18.endive`):
  - **A3:**
    - `expand: ['line_items.data.price.product', 'subscription', 'invoice']` works in one call (272 ms);
    - `session.invoice` expands to the first Invoice, which has `hosted_invoice_url`, so it's used for the receipt;
    - the email is in `customer_details.email` (`customer_email` is null);
    - `subscription.items.data[0].current_period_end` is set;
    - the lookup key and Product name are on the line item.
  - **U1:** an unknown well-formed id → `StripeInvalidRequestError`, `code: 'resource_missing'`, HTTP 404.
- Open questions: none.

## Requirements summary
- AC-1 the API summary (exact shape, `no-store`) · AC-2 success page + refresh · AC-3 `open` → Return to checkout · AC-4 `expired` → See plans ·
  AC-5 complete + unpaid → processing.
- AC-6 missing / malformed / unknown id (400 / 404, no Stripe call for malformed) · AC-7 Stripe down → 503 + Try again · AC-8 neutral loading ·
  AC-9 a declined-only session → `open` · AC-10 live + README.

## Approach

**No new dependencies.**

**Shared (`src/shared/plans.ts`).** Add the response type:
```ts
export type SessionSummary =
  | { state: 'complete'; planId: PlanId; planName: string; interval: Interval; amount: Money; email: string | null;
      nextBillingDate: string | null; receiptUrl: string | null }
  | { state: 'processing'; planName: string }
  | { state: 'open'; planId: PlanId; interval: Interval }
  | { state: 'expired' };
```
- `Money` is the existing type.
- `nextBillingDate` and `receiptUrl` are null-tolerant, so a partly-missing field degrades instead of hiding a real success.
- Add `parseLookupKey(key: unknown) → { planId, interval } | null`, the inverse of `lookupKey`, using `isPlanId`/`isInterval`.

**Server:**

| File | Change |
|---|---|
| `src/server/session-summary.ts` (new) | `SESSION_ID = /^cs_(test\|live)_[A-Za-z0-9]+$/` and `isSessionId(value)`. Pure `toSessionSummary(session: Stripe.Checkout.Session): SessionSummary` (rules below). `SUMMARY_EXPAND = ['line_items.data.price.product', 'subscription', 'invoice']` |
| `src/server/session-summary.test.ts` (new, tests first) | `isSessionId`: accepts `cs_test_…`/`cs_live_…`; rejects empty, `pi_…`, spaces, `cs_test_` alone, `../`, too long. `toSessionSummary`: the four states, all branches, using small hand-built session fixtures (typed with `as unknown as Stripe.Checkout.Session`) |
| `src/server/index.ts` | `GET /api/checkout-sessions/:id`. Always sets `Cache-Control: no-store`. An id failing `isSessionId` → 400 `invalid_session`. Otherwise `getStripe().checkout.sessions.retrieve(id, { expand: SUMMARY_EXPAND })` → 200 summary. Stripe error with `code === 'resource_missing'` → 404 `session_not_found`. Any other error, or a summary that throws → log `logSafeReason` → 503 `confirmation_unavailable`. Registered before the `/api` 404 |

**`toSessionSummary` rules (D-27):**
- **`status === 'expired'`** → `{ state: 'expired' }`.
- **`status === 'open'`** → `{ state: 'open', planId, interval }`, from `parseLookupKey(line_items.data[0].price.lookup_key)`.
  - If there's no line item or the key doesn't parse, throw (→ 503). A Bulu session always has one, so it isn't silently treated as anything else.
- **`status === 'complete'` and `payment_status` is `paid` or `no_payment_required`** → `complete`:
  - `planName` = Product `name`;
  - `amount` = `{ amount: amount_total, currency }`;
  - `email` = `customer_details?.email ?? null`;
  - `nextBillingDate` = ISO string of `subscription.items.data[0].current_period_end` (seconds), else null;
  - `receiptUrl` = `invoice.hosted_invoice_url ?? null`.
- **`status === 'complete'` and anything else** → `{ state: 'processing', planName }`.
- **Unknown status** → throw (→ 503). Never success.

**Client:**

| File | Change |
|---|---|
| `src/client/api.ts` | `fetchSessionSummary(id): Promise<SessionSummary>`. Throws a typed error carrying `status` so 400/404 → "not found" and anything else → "unavailable" |
| `src/client/pages/ReturnPage.tsx` (new) | Reads `session_id`. Missing → the not-found view, **no fetch**. Otherwise a small effect + state (`loading` / `notFound` / `unavailable` / summary), with an `attempt` counter for Try again; a StrictMode double GET is harmless (read-only). One view per state, each with `<title>`, one `h1` and one primary action. Focus moves to the region on Try again (as in BULU-3/4) |
| `src/client/App.tsx` | `<Route path="/return" element={<ReturnPage />} />` |
| `src/client/pricing.ts` | `formatDate(iso)` → "December 8, 2027" (`Intl.DateTimeFormat('en-US', { dateStyle: 'long' })`). Reuse `formatMoney`. Unit-tested if the existing `pricing.test.ts` makes that trivial |
| `src/client/styles/app.css` | A `.confirmation` card reusing tokens and the `.message-page` / `.plan-card` patterns: a coral check mark, a definition list for the details, button + text link. Works at 375 px |
| `README.md` | Remove the "ends on the 404" note. Say the full flow is live |

**The views (copy):**

| State | Content |
|---|---|
| loading | Placeholder card the size of the success card; a visually hidden status "Confirming your subscription…" |
| complete | h1 "You're subscribed"; lead "Welcome to {planName}."; a list: Plan · Billing ("$149.99 billed yearly" / "$8.99 billed monthly") · Email (omitted if null) · Next payment (omitted if null); **View receipt** link (`target="_blank" rel="noopener"`, label "View receipt (opens in a new tab)" for screen readers; omitted if null); button "Back to Bulu" → `/` |
| processing | h1 "Your payment is processing"; "We'll confirm your {planName} subscription as soon as your bank does." Button "Back to Bulu". No receipt |
| open | h1 "Your payment wasn't completed"; "You haven't been charged." Button **Return to checkout** → `/checkout?plan=…&interval=…` |
| expired | h1 "This checkout has expired"; "Nothing was charged. Pick a plan to start again." Button **See plans** → `/` |
| notFound | h1 "We couldn't find that checkout"; "The link may be incomplete." Button **See plans** |
| unavailable | h1 "We couldn't confirm your subscription right now"; "If you completed payment, it went through safely." Button **Try again** |

**Risks:**
- **BULU-6 will add "Manage subscription" to the `complete` view.** Keep the action row able to take a second button.
- **Date shown in the visitor's time zone.** A period end near midnight UTC can show the neighbouring day. Accepted: it's the same date Stripe's own receipt shows to most US customers.
- **Expand depth:** 4 levels (`line_items.data.price.product`) is Stripe's limit. It's verified working.

## Execution instructions
- Workspace: `C:\Users\ajbir\PersonalProjects\stripe`, branch `feature/BULU-5-success-page`. It must be clean before `/implement-spec`.
- Stack: Vite + React + TS (`src/client`), Express + TS (`src/server`), shared (`src/shared`). npm only.
- Implementation agent: `plinth-no-java`. Never commit. Stripe test mode only. Never read, print or log `.env`, keys or client secrets.
- The agent may make **read-only** Stripe calls (retrieve/list) for the smoke test. It must not create payments.
- Verify with: `npm run typecheck` · `npm test` · `npm run build` · curl smoke · G3 browser flow with `4242 4242 4242 4242` and `4000 0000 0000 0002`.

## Task list
| ID | Group | Task | Depends on | Parallel | Owned files | Acceptance (AC-n) | Verify | Agent |
|----|-------|------|------------|----------|-------------|-------------------|--------|-------|
| T1 | G1 | Shared `SessionSummary` + `parseLookupKey`; `session-summary.ts` (`isSessionId`, `toSessionSummary`, `SUMMARY_EXPAND`) with tests first | — | — | `src/shared/plans.ts`, `src/server/session-summary.ts`, `src/server/session-summary.test.ts` | AC-1, AC-3, AC-4, AC-5, AC-6, AC-9 | `npm test` | plinth-no-java |
| T2 | G1 | `GET /api/checkout-sessions/:id` (no-store, 400/404/503) | T1 | — | `src/server/index.ts` | AC-1, AC-6, AC-7 | curl smoke | plinth-no-java |
| T3 | G1 | Client: `fetchSessionSummary`, `ReturnPage`, `/return` route, `formatDate`, confirmation CSS | T1, T2 | — | `src/client/api.ts`, `src/client/pages/ReturnPage.tsx`, `src/client/App.tsx`, `src/client/pricing.ts` (+ test if present), `src/client/styles/app.css` | AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8 | typecheck, build | plinth-no-java |
| T4 | G1 | README: remove the 404 note | T3 | — | `README.md` | AC-10 | read | plinth-no-java |
| U1 | G2 | Review locally, commit G1, `fly deploy` | G1 | — | none | AC-10 | deploy | user (manual) |
| T5 | G3 | Verification in the main session (Claude in Chrome + read-only Stripe), live | U1 | — | screenshots, `progress.md` | AC-1–AC-10 | evidence table | main session |

**T2 smoke** (agent, local built server, read-only):
- the newest `complete` session id (from `sessions.list`) → 200, keys exactly as AC-1, `Cache-Control: no-store`. **Print keys and state only, never the email.**
- an `open` session id → `state: open` with plan and interval.
- an `expired` one if one exists; otherwise rely on the unit test.
- `abc` and `cs_test_../x` → 400 `invalid_session`.
- `cs_test_doesnotexist123` → 404 `session_not_found`.
- server started with `STRIPE_SECRET_KEY=sk_test_invalid` → 503 `confirmation_unavailable`.

**T5 (G3), what the main session checks:**
- **(a) AC-2, AC-10:** a 4242 payment live → `/return` success with the right plan, amount, email, date and receipt; screenshots at 1280 and 375; refresh is identical; the receipt opens Stripe's invoice for $149.99 (or the plan's amount).
- **(b) AC-3, AC-9:** pay attempt with `4000 0000 0000 0002` only, then open that session's `/return` URL → "wasn't completed" → Return to checkout loads the form for the same plan.
- **(c) AC-6:** `/return`, `/return?session_id=abc`, `/return?session_id=cs_test_unknown123` → not-found view (network log: no request for the first).
- **(d) AC-7, AC-8:** in-tab fetch override → the unavailable view → Try again → success; loading view observed (delayed fetch).
- **(e) AC-1:** curl the live API with the session id: keys, `no-store`.
- AC-4 and AC-5 are covered by unit tests (expired and paid-pending sessions can't be produced on demand).

AC coverage:
- AC-1 (T1, T2, T5e)
- AC-2 (T3, T5a)
- AC-3 (T1, T3, T5b)
- AC-4 (T1, T3)
- AC-5 (T1, T3)
- AC-6 (T1, T2, T3, T5c)
- AC-7 (T2, T3, T5d)
- AC-8 (T3, T5d)
- AC-9 (T1, T5b)
- AC-10 (T4, U1, T5a)

**No AC is uncovered.** AC-4 and AC-5 are verified by unit tests and code, since those states can't be forced on demand in test mode.

**Simple-rules pass (053):**
- **Cut:**
  - a `useSessionSummary` hook file (inline in the page; one use);
  - server caching;
  - showing the card brand and last 4 (out of scope);
  - `customer_email` fallback (null in practice; `customer_details.email` is the source);
  - resuming the open session in place.

## File checklist
- **New:**
  - `src/server/session-summary.ts`, `src/server/session-summary.test.ts`, `src/client/pages/ReturnPage.tsx`;
  - G3 screenshots in `docs/stories/BULU-5/screenshots/`.
- **Modified:**
  - `src/shared/plans.ts`, `src/server/index.ts`;
  - `src/client/{api.ts,App.tsx,pricing.ts,styles/app.css}` (+ `pricing.test.ts` if it exists);
  - `README.md`.
- **Not modified:** `package.json`, `fly.toml`, `scripts/**`, Dockerfile.

## Verification
- **G1:** typecheck, `npm test`, build; the T2 smoke.
- **G2:** the user's review + deploy.
- **G3:** the T5 evidence table + screenshots. Then `/code-review`, `/story-check BULU-5`, `/story-pr BULU-5`. After that the live URL can be shared (M2 met).

## Notes / risks / future slices
- **BULU-6** adds "Manage subscription" to the success view (Portal via the session id, D-11).
- **With more time:** a webhook-driven provisioning record (D-10); receipt emails in live mode; showing the card used.
