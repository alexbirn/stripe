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

## Next

User: decide the two polish notes. Then `/code-review`, `/story-check BULU-4`, `/story-pr BULU-4`, and BULU-5 straight after.
