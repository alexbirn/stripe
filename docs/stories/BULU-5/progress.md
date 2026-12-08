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

- **Live after the polish deploy:**
  - every view is a 576 px card with a 32 px heading on one line at 1280 (not completed, not found, success);
  - loading has exactly one (hidden) h1, "Confirming your subscription";
  - the success actions are unchanged.
  - Screenshots `success-1280-live.jpg` and `not-completed-live.jpg` were replaced with the new design.

## 2026-12-07: PR text

The latest /story-check has no open issues: polish 1 and 2 are done and verified live; the time-zone note was accepted in the plan.
The code is committed (eef0979, be081de, 663de89) on `main`. Only the docs below are uncommitted.

### Commit message (remaining uncommitted docs)

```text
BULU-5: Record live verification and refresh screenshots

Progress log for the story-check polish and its live check. The success and not-completed screenshots
now show the shared confirmation card.
```

### PR title

`BULU-5: Verified success page`

### PR description

```markdown
## Summary
After paying, a new subscriber lands on a success page built from what Stripe says now. It shows the plan, the amount
billed, the email, the next payment date, and a link to Stripe's hosted receipt. A payment that wasn't completed, an
expired or unknown checkout, or a Stripe outage never looks like success. This completes the brief: pick a plan →
subscribe → see that the payment went through.

## Changes
- **Server:**
  - `GET /api/checkout-sessions/:id` checks the id format (`cs_test_`/`cs_live_`) before calling Stripe, then does one
    `checkout.sessions.retrieve` (expanding line items' price and product, subscription, invoice).
  - It returns a fixed summary with `Cache-Control: no-store`. Errors: 400 `invalid_session`, 404 `session_not_found`,
    503 `confirmation_unavailable`.
  - `toSessionSummary` maps the session to `complete` (complete + paid), `processing`, `open` or `expired`. Success depends
    on Stripe's status alone; the plan name, plan and interval are best-effort.
  - The plan comes from the lookup key, else from the Product id plus the recurring interval, so a re-seed never breaks an
    old confirmation.
- **Client:**
  - `/return` page with one card per state:
    - success: plan, billing, email, next payment, View receipt, Back to Bulu;
    - processing, with Check again;
    - not completed, with Return to checkout for the same plan;
    - expired, with See plans;
    - not found, with See plans;
    - couldn't confirm, with Try again.
  - A same-size loading card, and a fresh state for each session id.
- **Shared:** the `SessionSummary` type and the `parseLookupKey`, `planFromProductId` and `intervalFromStripe` helpers.
- **Docs:** spec, plan, progress and screenshots in `docs/stories/BULU-5/`; D-27 and D-28; README now says the full flow is live.

## Decisions
- **D-27:** success means Stripe says `complete` and paid. Complete but unpaid is "processing". Display fields never turn a
  paid session into an error.
- **D-28:** the session lookup is narrow and uncached: id format checked first, fixed summary, `no-store`. Whoever holds the
  link can see the plan and email (accepted with D-11 for a test-mode demo).

## How to test
- `npm install && npm run dev` → http://localhost:5173 (`.env` needs the test keys; run `npm run seed` once).
- Choose Basic → Monthly and pay with `4242 4242 4242 4242` (any future date, any CVC, any ZIP).
  → `/return` shows "You're subscribed", Bulu Basic, $8.99 billed monthly, your email and the next payment date.
  → View receipt opens Stripe's hosted invoice. Refresh: identical.
- Start another checkout and pay with `4000 0000 0000 0002` (an inline decline). In the Dashboard, open that session
  (Checkout → Sessions), copy its id, and visit `/return?session_id=<id>` → "Your payment wasn't completed" → Return to checkout.
- Visit `/return` and `/return?session_id=abc` → "We couldn't find that checkout".
- `curl -i localhost:4242/api/checkout-sessions/abc` → 400 `invalid_session`, `Cache-Control: no-store`.
- Run `npm test`: 154 tests.

## Acceptance criteria
- [x] AC-1 API summary. Verified by a live GET: exactly the agreed keys and `no-store`; `session-summary.test.ts`.
- [x] AC-2 Success page. Verified by a live 4242 payment; the receipt opens `invoice.stripe.com` (paid $8.99); refresh is identical.
- [x] AC-3 Unfinished payment. Verified live with the declined session → "wasn't completed" → Return to checkout loads a new form.
- [x] AC-4 Expired. Verified by a unit test (can't be produced on demand).
- [x] AC-5 Paid but pending → processing. Verified by unit tests (can't be produced with the enabled methods).
- [x] AC-6 Bad or unknown ids. Verified live: a missing id makes no request; `abc` and an unknown id show not-found; the API returns 400 / 404.
- [x] AC-7 Stripe down. Verified live with a simulated 503: neutral copy and Try again, which then shows success.
- [x] AC-8 Loading. Verified live: busy state with "Confirming your subscription"; switching ids shows loading first.
- [x] AC-9 A declined card never shows success. Verified live (same session as AC-3).
- [x] AC-10 Live, and the brief is met. Verified: all of the above on https://bulu-demo.fly.dev; the README is updated.

## Screenshots
- `docs/stories/BULU-5/screenshots/success-1280-live.jpg`
- `docs/stories/BULU-5/screenshots/success-375-live.jpg`
- `docs/stories/BULU-5/screenshots/not-completed-live.jpg`

🤖 Generated with [Claude Code](https://claude.com/claude-code)
```

### Note material
- **Built:** the verified success page that completes the brief. `/return` never trusts the redirect: one server-side retrieve
  decides the state, and only `complete` + paid is shown as success, with Stripe's own hosted receipt as proof.
- **Judgment calls:**
  - The page fails safe in both directions. An unreadable session shows "couldn't confirm", never a guess; but cosmetic gaps
    (a deleted Product, a moved lookup key after a re-seed) never hide a real payment.
  - Return to checkout starts a fresh session instead of resuming the open one, so it can't double-charge.
- **AI use:**
  - The spec and plan were checked against the installed SDK types, plus read-only probes of a real session (expand depth, receipt source, 404 code).
  - plinth-tech-lead → plinth-no-java built it, tests first.
  - /code-review caught a real bug: a re-seed would strand paid customers on a 503. It also caught a stale view, and copy that claimed an unverified outcome.
  - Claude in Chrome paid with 4242 and 4000…0002 on the live site.
  - I overrode the agent's 24px heading after measuring alternatives in the browser.

## Next

Commit the docs. M2 is met: the live URL can be shared. Then `/story-start BULU-6` (Customer Portal).
