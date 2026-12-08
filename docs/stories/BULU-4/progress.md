# BULU-4: Embedded Checkout — progress

- **Key:** BULU-4 · **Roadmap:** M2 · **Estimate:** 40m
- **Branch:** `feature/BULU-4-embedded-checkout` (from `Develop` at e90ad1a; D-15)
- **Spec:** Approved 2026-12-07

## 2026-12-07: /story-start

- The command was invoked with the key only. The story text is the roadmap entry (see `ticket.md`).
- **Lenses** were applied proportionally: 022 skipped (not a bug). 021/023/024/025 are condensed into the spec. The roadmap entry is already
  a well-formed user story (014 not run).
- **Stripe facts.** The Stripe CLI isn't installed, so the SDK types and a web fetch were used instead.
  - **`stripe@23.2.0` types:**
    - `ui_mode` `'embedded_page'`;
    - `redirect_on_completion` defaults to `always`;
    - `return_url` is required for embedded mode with redirect-based methods;
    - `expires_at` defaults to 24 h;
    - `branding_settings` (`background_color`, `button_color`, `border_style` pill/rounded/rectangular, `font_family` incl. `inter`, no Manrope);
    - `adaptive_pricing.enabled` defaults to the Dashboard setting.
  - **Docs** (docs.stripe.com/payments/checkout/build-subscriptions, embedded-page variant; /payments/checkout/customization/appearance):
    the server returns `client_secret`; the React side uses `EmbeddedCheckoutProvider` + `EmbeddedCheckout` with `fetchClientSecret`;
    branding goes through `branding_settings` because host CSS doesn't cross the iframe.
  - **`@stripe/react-stripe-js@8.0.0`** (unpkg `.d.ts` + v8 release notes): both components still exported; the only breaking change
    is unrelated (`FinancialAccountDisclosure`). `@stripe/stripe-js` latest is 10.5.0 (peer `>=10.3 <11`).
  - **Not documented on the pages read:** CSP, wallet domain registration (→ U1), one-instance-per-page constraints.
- **Questions and answers:**
  1. How to handle `/return` before BULU-5? → **BULU-4 then BULU-5.** Until BULU-5 lands, a completed payment ends on the branded 404.
     The live URL isn't shared until both are deployed. Nothing unverified is ever shown as success (sequencing only, so not a D-n).
  2. How does the D-20 look reach the iframe? → in code via `branding_settings`, dark (**D-24**), with a light fallback if contrast fails.
  3. Which Checkout font? → Inter (**D-24**).
- **Decision made in drafting, approved with the spec:** **D-25** (the server decides the Price; body fields; session params; error codes).
- **Picked up from earlier stories:**
  - malformed JSON → 400 (BULU-2 code-review finding 5);
  - `pk_test_` in the bundle (BULU-1 AC-5 deferred clause).

## Open questions

- None open. U1 was resolved in `/story-plan` (docs) and done by the user. U2 was answered by the user (below).

## 2026-12-07: /story-plan

- No `design.md`: D-24 and D-25 were decided in the spec, and the new dependencies are named in `docs/architecture.md`. No slicing (one sitting).
- **U1 resolved from the docs** (docs.stripe.com/apple-pay?platform=web, /google-pay, /payments/payment-methods/pmd-registration):
  - embedded Checkout needs the domain registered for Apple Pay and Google Pay (hosted Checkout doesn't);
  - subdomains are registered individually;
  - Apple Pay can't be paid with Stripe test cards, so wallets are verified as **offered**.
- **Plan approved** by the user 2026-12-07. New runtime dependencies: `@stripe/stripe-js@^10.5.0` and `@stripe/react-stripe-js@^8.0.0`.
- **G0/U1 done by the user** (2026-12-07): registered the payment method domain `bulu-demo.fly.dev`, and enabled all six payment
  methods (Cards, Link, Apple Pay, Google Pay, PayPal, Cash App Pay). No method was reported unavailable (U2). G3 confirms against the session's
  `payment_method_types`.
- `cspell.json`: added the workspace path's user segment (it appears in every plan's Execution instructions).

## 2026-12-07: /implement-spec G1 (T1–T5)

- plinth-tech-lead → plinth-no-java, one serial handoff. Skills applied: 054 (TDD: T2/T3 failed first), 053, stripe-best-practices.
- **Main session re-checked:**
  - typecheck clean;
  - `npm test` 84/84 (52 existing + 21 `checkout.ts` + 11 catalog);
  - build OK;
  - bundle `pk_test_` ×1, no `sk_`/`rk_` keys.
- **Coder's local smoke** (built server):
  - 200 `{clientSecret}` only;
  - 400 `invalid_plan` (gold, weekly, `{}`);
  - extras ignored: a retrieved session showed `bulu_standard_annual` ×1, $149.99, `embedded_page`, USD, adaptive pricing off, D-24 branding;
  - 400 `invalid_json`;
  - bad key → 503 `checkout_unavailable`;
  - `X-Forwarded-Proto: https` → https `return_url`;
  - `/api/plans` has no `price_`/`prod_` ids.
  - Three open test-mode sessions were left (no charge).
- **Deviations accepted:**
  - the dedupe map drops settled requests (a later visit always gets a new session);
  - `PaymentPanel` renders the panel `<section>` itself (focus on retry, `aria-busy`);
  - `logSafeReason` exported from `catalog.ts`.
- **Session `payment_method_types`:** `card, klarna, link, cashapp, amazon_pay`.
  - PayPal is not offered (U2).
  - Klarna and Amazon Pay are on in the Dashboard but weren't in D-7's list. The user decides.
- **Known edge (outside ACs):** if js.stripe.com fails to load, the panel shows Stripe's empty container instead of our message.
  With more time.

## 2026-12-07: G2 + G3 (T6) verification

- **G2 (user):** committed G1 and deployed. In the Dashboard, PayPal isn't available (U2 → left out); Klarna and Amazon Pay are kept (**D-26** amends D-7).
- **G3:** live on https://bulu-demo.fly.dev, Claude in Chrome, plus read-only Stripe API calls (secret key loaded from `.env` by Node, never printed).

| AC | Result | Evidence |
|---|---|---|
| AC-1 | Pass | Retrieved the completed live session: `subscription`, `embedded_page`, `bulu_standard_annual` ×1, USD, $149.99, branding `#0e0b1f`/`#ff6b5a`/pill/inter |
| AC-2 | Pass | Live POSTs: gold / weekly / `Standard` / `{}` → 400 `invalid_plan`; `{bad` → 400 `invalid_json`. Extra fields ignored (G1 smoke: retrieved session `bulu_standard_annual` ×1 despite `priceId`/`quantity: 9`) |
| AC-3 | Pass (local) | G1 smoke: bad secret key → 503 `checkout_unavailable`, logged without secrets. Not forced live |
| AC-4 | Pass | 1280 + 375 screenshots. Summary and panel tops fixed (135 / 528 px at 375) from placeholder to form; the panel grows downward 512 → 901 px as Stripe renders. No horizontal overflow at 375. A4: the form draws its fields on a white card over the dark background, so it is legible; no fallback needed |
| AC-5 | Pass | 4242 → redirected to `https://bulu-demo.fly.dev/return?session_id=…` (404 until BULU-5, as agreed). Stripe: session `complete`/`paid`, Subscription **active** on `bulu_standard_annual`, invoice **paid** $149.99 |
| AC-6 | Pass | The form offers Apple Pay, Link, Amazon Pay, Card, Google Pay, Cash App Pay, Klarna, Bank (Link). `payment_method_types` matches D-26 |
| AC-7 | Pass | 4000 0000 0000 0002 → inline "Your credit card was declined…", URL unchanged; then 4242 on the same form succeeded (the AC-5 payment) |
| AC-8 | Pass | Session request failed in-tab → summary stays, panel "Payment is temporarily unavailable." + Try again → form mounts, focus on the Payment region (2 POSTs: fail, success). `plan=gold` and `interval=weekly` → "That plan isn't available", 0 POSTs |
| AC-9 | Pass | Change plan → Monthly → Premium → new form at $19.99/month |
| AC-10 | Pass | Live bundle: `pk_test_` ×1, `sk_`/`rk_` 0. The missing-key branch is covered by code (`getStripe()` → null → panel message); not forced live |
| AC-11 | Pass | All of the above on the live site; `return_url` = `https://bulu-demo.fly.dev/return?session_id={CHECKOUT_SESSION_ID}` |

- **Screenshots:** `screenshots/checkout-1280-live.jpg`, `checkout-375-live.jpg`, `payment-unavailable-live.jpg`.
- **Stripe test data created:** 1 Customer with an active Standard annual Subscription; the decline attempt; a few open sessions (expire in 24 h).
- **Polish notes for /story-check:**
  1. Stripe's form repeats the plan name and price above the wallets (its own summary), so the price shows twice side by side at 1280.
  2. "Bank — $5 back" is Link's bank payment, which D-7/D-26 didn't name. Check whether it settles instantly (D-7 left delayed methods off).

## 2026-12-07: /code-review (e90ad1a..HEAD)

- The user kept Link's "Bank" (Instant Bank Payments): instant confirmation per Stripe's Link panel, so it fits D-7 (recorded in D-26).
- **Findings and the user's answers:**
  1. Stripe.js failing to load left a blank panel (important) → **fix**.
  2. `return_url` built from the `Host` header → **fix**: `APP_ORIGIN` in production (D-25 amended).
  3. Other body-parser 4xx errors (413/415) returned 500 → **fix**: pass them through as `invalid_request`.
  4. Try again does nothing when there's no publishable key → **fix**: no retry button in that case.
  5. No rate limit → **no** (already out of scope; with more time).
- Fixes delegated to plinth-no-java.

- **Review fixes verified** (main session: 87/87 tests, typecheck, build) **and live after deploy:**
  - new sessions' `return_url` = `https://bulu-demo.fly.dev/return?…` (from `APP_ORIGIN`);
  - a ~200 KB body → 413 `invalid_request`; `{bad` → 400 `invalid_json`; `gold` → 400 `invalid_plan`; a valid body → 200 `{clientSecret}`;
  - the Premium annual form loads at $199.99.
  - A spoofed `Host` can't reach the app through fly's proxy (it routes by host), so `APP_ORIGIN` is defence in depth. The coder's local smoke showed it overrides a spoofed `Host`.
  - **Not browser-tested:** blocked Stripe.js (fix 1) and the no-key case (fix 4). Both are covered by code review, typecheck and build.

## 2026-12-07: /story-check

- **Checkout:** `main` at 5e64597. Develop, the feature branch and main all contain HEAD. The diff is against e90ad1a (the pre-story base).
- **Mechanical:** typecheck ✔ · `npm test` 87/87 ✔ · build ✔ · no lint script.
- **Secrets:** the only hit is the placeholder `sk_test_invalid` in the plan. `STRIPE_SECRET_KEY` is not used in `src/client`.
- **Trust boundary and cleanliness:** trust boundary ✔ (only `planId`/`interval` are read; the Price comes from the catalog). No `console.log`, TODOs or debugger statements.
- **Files:** match the plan's checklist, plus `README.md` and `fly.toml` (review fix 2) and `cspell.json` (plan phase). No accidental files.
- **UI:** walked the flow on the live site in G3 and the post-fix recheck (summary → form → decline → 4242 → `/return` 404 until BULU-5; failure → Try again; Change plan; 375 px).
- **ACs:** AC-1…AC-11 have evidence (G3 table). Partial: AC-3 and AC-10's missing-key branch were checked locally or by code only.
- **Issues raised:** `docs/architecture.md` drift (payment methods, `return_url` origin, the "rejected" wording); the completed-payment 404 (BULU-5, agreed).

- **Story-check issues resolved (user: docs only):** `docs/architecture.md` now covers payment methods (D-26), the trust-boundary wording and the `return_url` origin (`APP_ORIGIN`). `README.md` states the `/return` 404 until BULU-5 and the `APP_ORIGIN` deploy step.

## 2026-12-07: PR text

The latest /story-check has no open issues: the architecture drift is fixed and the `/return` 404 is agreed and documented until BULU-5.
The code is already committed (ff2e698, 5e64597) and is on `Develop` and `main`. Only the docs below are uncommitted.

### Commit message (remaining uncommitted docs)

```text
BULU-4: Sync architecture and README with Embedded Checkout

Architecture now lists the payment methods the account offers (D-26), says a client-sent
Price ID or amount is ignored rather than rejected, and takes return_url from APP_ORIGIN (D-25).
README notes that a completed payment ends on the 404 until BULU-5, and adds the APP_ORIGIN deploy step.
```

### PR title

`BULU-4: Embedded Checkout for subscriptions`

### PR description

```markdown
## Summary
A subscriber who chose a plan can now pay without leaving Bulu. Stripe's Embedded Checkout sits next to the order
summary, offers the payment methods enabled in the Dashboard, and creates the Customer and an active Subscription
on exactly the Price the page showed.

## Changes
- **Server:**
  - `POST /api/checkout-sessions` reads only `planId` and `interval`, takes the Price from the validated catalog cache,
    and creates a Checkout Session (`mode: subscription`, `ui_mode: embedded_page`, one line item, `adaptive_pricing` off,
    branding in code). It returns only `{ clientSecret }`.
  - Errors: 400 `invalid_plan`, 400 `invalid_json`, 4xx `invalid_request` for other body errors, and 503 `checkout_unavailable`.
  - `return_url` comes from `APP_ORIGIN` in production (from the request in dev).
  - The catalog keeps a lookup-key → Price-id map next to the public plans. Ids never leave the server.
- **Client:**
  - `PaymentPanel` creates the session and mounts `EmbeddedCheckoutProvider`/`EmbeddedCheckout` in the panel BULU-3 reserved.
  - It shows a placeholder while loading. If the session request or Stripe.js fails, it shows "Payment is temporarily unavailable" with Try again.
  - A new plan or interval gets a new session, and React StrictMode doesn't create duplicates.
  - The publishable key is read through `import.meta.env`, so it is now in the bundle.
- **Shared:** the `CheckoutSessionResponse` type.
- **Config:** `@stripe/stripe-js@^10.5.0` and `@stripe/react-stripe-js@^8.0.0`; `APP_ORIGIN` in `fly.toml`.
- **Docs:** spec, plan, progress and screenshots in `docs/stories/BULU-4/`; D-24, D-25 and D-26; architecture and README synced.

## Decisions
- **D-24:** Checkout is branded in code with `branding_settings` (dark, coral, pill, Inter). CSS can't cross Stripe's iframe.
- **D-25:** the server alone decides what is charged. It sets the session params and error codes, and `return_url` comes from `APP_ORIGIN`.
- **D-26:** payment methods are whatever the test account offers: Cards (+ Apple/Google Pay), Link (+ instant Bank),
  Cash App Pay, Klarna and Amazon Pay. PayPal isn't available. Amends D-7.

## How to test
- `npm install && npm run dev` → http://localhost:5173 (`.env` needs the test keys; run `npm run seed` once).
- Choose Standard → Annual → the summary shows $149.99 billed yearly and the payment form loads beside it.
- Pay with `4000 0000 0000 0002` (any future date, any CVC, any ZIP) → an inline decline, and you stay on the page.
  Then pay with `4242 4242 4242 4242` → you're redirected to `/return?session_id=…`, which shows the 404 until BULU-5.
- Stripe Dashboard (test) → Customers: a new customer with an **active** Standard annual subscription and a **paid** $149.99 invoice.
- Tampering checks:
  - `curl -X POST localhost:4242/api/checkout-sessions -H 'content-type: application/json' -d '{"planId":"gold","interval":"annual"}'` → 400 `invalid_plan`.
  - The same with `-d '{bad'` → 400 `invalid_json`.
- Click "Change plan", then Monthly → Premium → a new form at $19.99/month.
- Run `npm test`: 87 tests.

## Acceptance criteria
- [x] AC-1 The right session. Verified by retrieving the completed live session in Stripe, and by `checkout.test.ts`.
- [x] AC-2 Tampering is rejected or ignored. Verified by live curl (400s) and the unit tests. A local retrieve showed `priceId`/`quantity` ignored.
- [x] AC-3 Checkout unavailable → 503. Verified by a local smoke test with an invalid key. Not forced live.
- [x] AC-4 Branded form beside the summary. Verified by screenshots at 1280 and 375. The summary never moves, and the dark form is legible.
- [x] AC-5 4242 subscribes. Verified live: redirected to `/return`, active Subscription, paid $149.99 invoice.
- [x] AC-6 Payment methods. Verified from the live form and the session's `payment_method_types` (D-26).
- [x] AC-7 A decline stays on the form. Verified live with 4000…0002, then 4242 on the same form.
- [x] AC-8 Failure, Try again, and bad links. Verified live with a simulated failed request: the panel message, Try again, and the form mounting. Bad links send no request.
- [x] AC-9 Change plan starts fresh. Verified live: Premium monthly at $19.99.
- [x] AC-10 Keys in the bundle. Verified on the live bundle: `pk_test_` ×1, no `sk_`/`rk_`. The missing-key branch was checked by code review.
- [x] AC-11 Live. All of the above ran on https://bulu-demo.fly.dev; `return_url` is the fly origin.

## Screenshots
- `docs/stories/BULU-4/screenshots/checkout-1280-live.jpg`
- `docs/stories/BULU-4/screenshots/checkout-375-live.jpg`
- `docs/stories/BULU-4/screenshots/payment-unavailable-live.jpg`

🤖 Generated with [Claude Code](https://claude.com/claude-code)
```

### Note material
- **Built:** Embedded Checkout on the Checkout Sessions API. A server-only trust boundary decides the Price from the validated catalog,
  and the client's choice is just a plan and an interval. Branding is in code, so the Stripe iframe looks like Bulu without a Dashboard step.
- **Judgment calls:**
  - The panel fetches the client secret itself instead of using `fetchClientSecret`, so a failure shows Bulu's own message.
  - Payment methods stayed in the Dashboard. PayPal was unavailable; Klarna, Amazon Pay and Link's instant Bank were kept on purpose (D-26).
  - Shipping BULU-4 before the success page was explicit sequencing: nothing unverified is ever shown as "success".
- **AI use:**
  - The main session wrote the spec and plan, checking Stripe facts against the installed SDK types and docs.stripe.com.
  - plinth-tech-lead → plinth-no-java implemented it, tests first.
  - /code-review found the blank panel when Stripe.js is blocked, and a Host-derived `return_url`. Both were fixed.
  - Claude in Chrome ran a real 4242 payment and checked the result read-only through the API.
  - I overrode the plan's "Host is acceptable" risk call after review, and dropped the suggested rate limit as out of scope.

## Next

Commit the docs. Then `/story-start BULU-5` (verified success page) before sharing the live URL.
