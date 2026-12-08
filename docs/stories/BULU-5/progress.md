# BULU-5: Verified success page — progress

- **Key:** BULU-5 · **Roadmap:** M2 (the brief is met here) · **Estimate:** 30m
- **Branch:** `feature/BULU-5-success-page` (from `Develop` at 101182c; D-15)
- **Spec:** Approved 2026-12-07

## 2026-12-07: /story-start

- The command was invoked with the key only. The story text is the roadmap entry (see `ticket.md`).
- **Lenses:** 021/023/024/025 are condensed into the spec; 022 skipped (not a bug); 014 not run (already a user story).
- **Stripe facts** (`stripe@23.2.0` types; docs.stripe.com/payments/checkout/build-subscriptions, embedded-page variant):
  - Session `status` is `open`/`complete`/`expired`; `payment_status` is `paid`/`unpaid`/`no_payment_required`.
  - The return page branches on `status` (remount Checkout when it's `open`).
  - `current_period_end` is on the subscription **item** in the pinned API.
  - `Invoice.hosted_invoice_url` exists.
- **Question:** link to Stripe's hosted receipt? → **Yes** (`receiptUrl`, D-27).
- **Decisions made in drafting, approved with the spec:** D-27 (success = complete + paid; the state mapping) and D-28 (narrow, uncached lookup; error codes).

## Open questions

- A3: does `session.invoice` hold the first invoice in subscription mode, or must it come from `subscription.latest_invoice`? Settled in `/story-plan`.
- U1: what Stripe returns for a well-formed but unknown `cs_test_…` id (expected 404 `resource_missing`).

## 2026-12-07: /story-plan

- No `design.md` (no new dependency or architecture choice; D-27/D-28 cover it).
- **A3 and U1 settled** with a read-only retrieve of the completed BULU-4 session:
  - the expand works in one call (272 ms);
  - `session.invoice.hosted_invoice_url` is the receipt;
  - the email is in `customer_details.email`;
  - the period end is on the subscription item;
  - an unknown id → `resource_missing` 404.
- **Plan approved:** the user committed it and ran `/implement-spec`. Status set to Approved afterwards (it had been committed as Draft).

## 2026-12-07: /implement-spec G1 (T1–T4)

- plinth-tech-lead → plinth-no-java. Skills applied: 054 (T1 and `formatDate` tests first), 053, stripe-best-practices.
- **Main session re-checked:** typecheck ✔ · `npm test` 130/130 ✔ · build ✔. Read `session-summary.ts` and the route: they match D-27/D-28.
- **Coder's local smoke** (built server, read-only):
  - complete → 200 with the exact AC-1 keys and `no-store`;
  - open → `{state, planId, interval}`;
  - `abc` / `..` → 400 `invalid_session`;
  - unknown id → 404 `session_not_found`;
  - bad key → 503 `confirmation_unavailable`.
- **Deviations accepted:**
  - `parseLookupKey` tests live in `src/shared/plans.test.ts`;
  - fail-safe throws (→ 503) for a complete session with no amount, a non-USD currency, or an unexpanded or deleted Product;
  - an id longer than 200 characters → 400;
  - a new `ApiResponseError` in `api.ts`.
- **Left for G3:** the UI at 375 px and the loading-placeholder size.

## 2026-12-07: G2 + G3 (T5) verification, live

- **G2 (user):** committed G1 and deployed.
- **G3:** run on https://bulu-demo.fly.dev with Claude in Chrome plus read-only Stripe calls.

| AC | Result | Evidence |
|---|---|---|
| AC-1 | Pass | Live GET on the paid session: 200, `Cache-Control: no-store`, keys exactly `amount, email, interval, nextBillingDate, planId, planName, receiptUrl, state`; `complete`, basic/monthly, 899 usd |
| AC-2 | Pass | A 4242 payment on Basic monthly was redirected to `/return`. The page shows "You're subscribed", "Welcome to Bulu Basic.", Plan, "$8.99 billed monthly", the email, "Next payment January 7, 2027", Back to Bulu and View receipt (`invoice.stripe.com`, `_blank`, `noopener`, "(opens in a new tab)"). After a reload the `main` text is identical. Stripe: invoice paid, 899 |
| AC-3 | Pass | The declined-only session (`open`/`unpaid`) → "Your payment wasn't completed / You haven't been charged." → Return to checkout → `/checkout?plan=standard&interval=monthly` with a new form |
| AC-4 | Unit test | Expired sessions can't be produced on demand |
| AC-5 | Unit test | Complete-but-unpaid can't be produced with the enabled methods |
| AC-6 | Pass | No id → not-found view and 0 requests. `abc` and an unknown `cs_test_…` → "We couldn't find that checkout" + See plans. Live API: 400 `invalid_session`, 404 `session_not_found`, both `no-store` |
| AC-7 | Pass | A simulated 503 in-tab → "We couldn't confirm your subscription right now" + Try again only → focus moves to the region → success |
| AC-8 | Pass | During a 1.5 s delayed fetch: `aria-busy`, status "Confirming your subscription…", no other state shown |
| AC-9 | Pass | Same as AC-3: a `4000 0000 0000 0002` attempt stayed inline on the form, and its `/return` URL shows the open state, never success |
| AC-10 | Pass | All of the above on the live site; the README no longer mentions the 404 |

- **375 px:** no horizontal overflow; the card fits. The placeholder is 431 px and the card 498 px, both at the same top, so the growth is below.
- **Screenshots:** `screenshots/success-1280-live.jpg`, `success-375-live.jpg`, `not-completed-live.jpg`.
- **Stripe test data:** 1 Customer with an active Basic monthly subscription; 1 open session with a declined attempt.
- **Polish notes for /story-check:**
  1. The loading view has no `h1`; it only has the status text.
  2. The non-success views are bare text, not the success card, and "Your payment wasn't completed" wraps into two lines at 1280.
  3. The next payment shows in local time: the period ends 2027-01-08 02:01 UTC, which is January 7 in US time zones. Accepted in the plan.

## 2026-12-07: /code-review (user-run)

- **Findings and the user's answers:**
  1. A re-seed moves lookup keys, so a paid session got a 503 forever → **fix:** fall back to the Product id and the recurring interval.
  2. An unreadable product name hid a success → **fix:** success from status alone; name/plan/interval nullable (D-27 amended).
  3. Stale view when `session_id` changes → **fix**.
  4. "Processing" promised an update that never comes → **fix:** Check again button.
  5. Billing shows `amount_total`, not the recurring price → **no change** (no discounts or trials in scope; with more time).
  6. The "unavailable" copy claimed an unverified outcome → **fix:** "it's safe with Stripe. Try again in a moment." (AC-7 amended).
  7. Email visible to whoever holds the link, and no rate limit → **no change** (D-28 accepts it).
- Fixes delegated to plinth-no-java.

- **Review fixes verified** by the main session: typecheck ✔ · 154/154 tests ✔ · build ✔. Read the `session-summary.ts` diff.
  - Plan identity: lookup key → else Product id + recurring interval, via the new `planFromProductId` and `intervalFromStripe`.
  - A paid session never throws on display fields. A paid session with no line items now also returns `complete` with null details (same rule, accepted).
  - Stale view: `ReturnPage` keys an inner `SessionView` by `session_id`.
  - Local smoke: the newest paid session → `complete`, basic / monthly / "Bulu Basic".
  - **Browser recheck after deploy:** switching between session ids and the new copy.

- **Live recheck after the review-fix deploy:**
  - the paid session still shows full success (Bulu Basic, $8.99 billed monthly, January 7, 2027, receipt);
  - switching in-app to the declined session shows loading first, then "Your payment wasn't completed" (no stale card);
  - a simulated 503 shows the new copy "If you completed payment, it's safe with Stripe. Try again in a moment."
  - The processing **Check again** button can't be reached live (no delayed methods), so it's covered by typecheck and build only.

## 2026-12-07: /story-check

- **Checkout:** `main` at be081de (BULU-5 code is committed). Diff against 101182c (the pre-story base).
- **Mechanical:** typecheck ✔ · `npm test` 154/154 ✔ · build ✔ · no lint script.
- **Secrets:** the only hit is the placeholder `sk_test_invalid` in the plan. `STRIPE_SECRET_KEY` is not used in `src/client`.
- **Trust boundary:** unchanged. The new GET only reads a session by a format-checked id; no amount or Price comes from the client.
- **Cleanliness and files:** no debug code or TODOs. Files match the plan's checklist (plus `src/shared/plans.test.ts`, which holds the helper tests). No accidental files.
- **UI:** walked live in G3 and the post-fix recheck.
- **ACs:** AC-1, 2, 3, 6, 7, 8, 9, 10 live; AC-4 and AC-5 by unit tests (they can't be produced on demand). None uncovered.
- **Issues raised:** polish only. The loading view has no heading; non-success views are bare text, and one heading wraps at 1280.

- **Story-check polish 1 and 2 done** (user approved, plinth-no-java):
  - the loading view has a visually hidden h1;
  - the non-success views use the confirmation card (no check mark);
  - the card heading is `clamp(1.75rem, 1.5rem + 1vw, 2rem)` and the card is 36rem wide. 24px was tried first and read too small; sizes were measured in the browser.
  - Checked on a local production build: "Your payment wasn't completed" is one line at 1280; the success card is unchanged apart from the heading; one h1 in every view (loading "Confirming your subscription"); loading and success cards are both 576 px wide, at heights 435 → 502.
  - typecheck ✔, 154/154 ✔, build ✔.

## Next

`/code-review`, `/story-check BULU-5`, `/story-pr BULU-5`. After that, M2 is met and the live URL can be shared.
