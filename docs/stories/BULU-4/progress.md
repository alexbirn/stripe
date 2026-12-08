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

## Next

User: commit the spec/plan docs (clean tree). Then `/implement-spec docs/stories/BULU-4/BULU-4.plan.md G1`.
