# BULU-4: Embedded Checkout — Functional Specification

Status: Approved (2026-12-07)
Date: 2026-12-07 · Estimate: 40m · Roadmap: M2 · Decisions: D-5, D-6, D-7, D-9, D-10, D-16, D-18, D-19, D-20, D-22 (+ new D-24, D-25 below)

## Summary

Add the payment step. `POST /api/checkout-sessions` takes only a plan and an interval, validates them against the live
catalog, and creates a Stripe **Checkout Session** with these settings:
- `mode: 'subscription'` and `ui_mode: 'embedded_page'`;
- the plan's Price, resolved server-side;
- a `return_url` to `/return?session_id={CHECKOUT_SESSION_ID}`.

The `/checkout` page mounts Stripe's Embedded Checkout in the panel BULU-3 reserved, next to the order summary. The form is
branded like Bulu through `branding_settings`. Payment methods come from the Dashboard (D-7). This story meets the brief's
"use the Checkout Sessions API" and "payment methods that make sense". BULU-5 then verifies the result on `/return`.

## User story

As a **subscriber who chose a plan**, I want to pay without leaving Bulu, using a payment method I already use, so that
signing up is fast and trustworthy.

## Framing (021)

- **Problem:** a visitor can choose a plan, but there is no way to pay. The brief's flow stops before "subscribe".
- **Current state:**
  - `/checkout` (BULU-3) shows a validated summary and a placeholder panel.
  - The server has `GET /api/plans` only. The catalog already holds the six active Prices, checked against their Products (D-19),
    but it doesn't expose their ids.
  - The publishable key is a build arg that no code reads yet, so it isn't in the bundle (BULU-1 AC-5, deferred).
  - A malformed JSON body to `/api` returns 500 (BULU-2 code review, deferred to this story).
- **Desired state:**
  - the visitor pays inside Bulu with a card, a wallet, Link, PayPal or Cash App Pay;
  - Stripe creates the Customer and an active Subscription on exactly the Price the page showed;
  - a tampered request can't change what is charged.
- **Stakeholders:** subscribers; the business in the meeting (the Dashboard shows Customer, Subscription and Invoice); reviewers (security
  and craft); BULU-5 (reads the session on `/return`); BULU-6 (the Portal, reached from the session's customer).
- **Success:** the ACs below pass locally and on https://bulu-demo.fly.dev with Stripe test cards.

## Assumptions & unknowns (023)

| # | Item | Type | Impact if wrong | Confidence | Validation |
|---|---|---|---|---|---|
| A1 | The values are `ui_mode: 'embedded_page'` and `return_url` with `{CHECKOUT_SESSION_ID}`. `redirect_on_completion` defaults to `always`; `cancel_url`/`success_url` aren't allowed in this mode | Assumption | High | **Verified** (`stripe@23.2.0` types; docs.stripe.com/payments/checkout/build-subscriptions, embedded-page variant, 2026-12-07) | AC-1 |
| A2 | `@stripe/react-stripe-js@8.0.0` exports `EmbeddedCheckoutProvider` and `EmbeddedCheckout`. Its options take `fetchClientSecret` (or `clientSecret`) and `onComplete`. Peer `@stripe/stripe-js` must be `>=10.3 <11` (latest 10.5.0) | Assumption | High | **Verified** (unpkg v8.0.0 `.d.ts`; v8 release notes list no embedded-checkout breaking change) | Typecheck |
| A3 | `branding_settings` (`background_color`, `button_color`, `border_style`, `font_family`) applies to `embedded_page` sessions. `font_family` allows `inter`, not Manrope | Assumption | Medium | **Verified** (SDK types; appearance docs, full-page example uses it with `embedded_page`) | AC-4 |
| A4 | Stripe renders a **dark** (`#0E0B1F`) background legibly: inputs, labels and errors meet contrast | Assumption | Medium | Low (no docs guidance) | AC-4 visual check. **Fallback:** drop `background_color` (a light form with a coral button) |
| A5 | `adaptive_pricing: { enabled: false }` keeps every session in USD whatever the account's Dashboard default (D-7) | Assumption | Medium | High (SDK: "defaults to your dashboard setting") | AC-1 |
| A6 | Cards, Apple Pay, Google Pay, Link, PayPal and Cash App Pay support `subscription` mode in Checkout for US/USD | Assumption | Medium | Medium (checked 2026-12-06 for the architecture) | U-task + AC-6 |
| A7 | fly.io's proxy forwards the original host and `https`, so a `return_url` built from the request is `https://bulu-demo.fly.dev/return?…` | Assumption | High | Medium | AC-11 on live |
| A8 | A session expires 24 h after creation by default. A fresh `/checkout` load always creates a new session, so expiry needs no handling | Assumption | Low | **Verified** (SDK types) | — |
| U1 | Do wallets (Apple Pay, Google Pay) in Embedded Checkout need the `bulu-demo.fly.dev` domain registered as a payment method domain? | Unknown | Medium (wallets silently missing) | — | Plan checks docs. If needed, a manual Dashboard step |
| U2 | Is Cash App Pay or PayPal unavailable in this account or test mode (e.g. PayPal needs onboarding)? | Unknown | Low | — | U-task notes what the Dashboard allows; AC-6 lists what's offered |

## Context (024)

- **Systems:**
  - React client: `/checkout` mounts the form.
  - Express server: the new POST route.
  - Stripe: Checkout Sessions, Customers, Subscriptions, Invoices, PaymentIntents.
  - Stripe Dashboard: payment methods.
  - js.stripe.com: the iframe.
  - fly.io: proxy, origin.
- **Flow:**
  1. `/checkout?plan&interval`
  2. `POST /api/checkout-sessions {planId, interval}`
  3. Validate and resolve the Price from the catalog cache (D-9, D-19)
  4. `checkout.sessions.create`
  5. `{ clientSecret }` returned to the browser
  6. `EmbeddedCheckoutProvider` mounts the iframe
  7. The customer pays
  8. Stripe redirects to `/return?session_id=cs_…` (BULU-5)
- **Ownership:** the candidate owns the code. Payment-method settings live in the user's Stripe Dashboard (manual). Stripe and fly.io are
  external.
- **Downstream:** BULU-5 retrieves the session by id. BULU-6 uses the session's `customer`.

## Quality attributes (025), prioritized

1. **Correct money and the trust boundary:**
   - the server alone decides the Price, from the validated catalog;
   - the body's `planId`/`interval` are checked with the shared guards;
   - any other field (`priceId`, `amount`, `quantity`) is ignored;
   - the session's line item is always the catalog Price with quantity 1.
2. **Security:**
   - the secret key stays server-side; the publishable key is the only key in the bundle;
   - errors are logged without secrets or card data (Stripe's iframe holds all payment data);
   - responses carry only `clientSecret`.
3. **Craft:**
   - the form sits in the reserved panel with no layout jump;
   - it looks like part of Bulu (dark, coral, pill, Inter);
   - the summary and the form always show the same plan and amount;
   - loading and failure states in the panel match BULU-3's patterns.
4. **Resilience:**
   - catalog or Stripe failure → JSON 503 and a panel message with Try again;
   - malformed JSON → 400, not 500;
   - a bad link never creates a session.
5. **Changeability:** payment methods are toggled in the Dashboard with no deploy (D-7); branding is versioned in code.

## Acceptance criteria (058)

Test cards: `4242 4242 4242 4242` (succeeds), `4000 0000 0000 0002` (declined). Any future expiry, any CVC, any ZIP.

- **AC-1: The server creates the right session.**
  *Given* the seeded catalog, *when* the client sends `POST /api/checkout-sessions` with `{"planId":"standard","interval":"annual"}`,
  *then* the response is 200 with exactly `{ "clientSecret": "…" }`. Stripe then has a Checkout Session with:
  - `mode` `subscription` and `ui_mode` `embedded_page`;
  - one line item: the active Price with lookup key `bulu_standard_annual`, quantity 1;
  - `return_url` = `<request origin>/return?session_id={CHECKOUT_SESSION_ID}`;
  - adaptive pricing disabled, currency `usd`;
  - the D-24 branding settings.
- **AC-2: Tampering is rejected or ignored.**
  - *Given* a body whose `planId` isn't `basic`/`standard`/`premium`, or whose `interval` isn't `monthly`/`annual` (missing,
    wrong case or wrong type), *when* it is posted, *then* the response is 400 `{ "error": { "code": "invalid_plan", … } }` and no
    session is created.
  - *Given* a valid body that also carries `priceId`, `amount` or `quantity`, *when* it is posted, *then* the session uses the catalog
    Price at quantity 1, and the extra fields have no effect.
  - *Given* a malformed JSON body, *when* it is posted, *then* the response is 400 `{ "error": { "code": "invalid_json", … } }`, not 500.
- **AC-3: Checkout unavailable.**
  *Given* the catalog can't be loaded, or Stripe rejects or fails the session create, *when* the client posts a valid choice,
  *then* the response is 503 `{ "error": { "code": "checkout_unavailable", … } }`. The failure is logged server-side without secrets.
- **AC-4: The payment form appears beside the summary.**
  *Given* `/checkout?plan=standard&interval=annual`, *when* the page loads, *then*:
  - the summary (BULU-3) shows Bulu Standard at $149.99 billed yearly;
  - the reserved panel shows Stripe's embedded form for the same plan and amount;
  - the form uses Bulu's branding: dark background (or the A4 fallback), a coral pay button, pill shapes, Inter;
  - until the form is ready, the panel shows a loading state the same size, with no layout jump.
- **AC-5: Paying with a test card subscribes.**
  *Given* the form for Standard annual, *when* the customer pays with `4242 4242 4242 4242`, *then*:
  - Stripe redirects the browser to `/return?session_id=cs_…` (that page is BULU-5's);
  - the Stripe Dashboard shows a new Customer with an **active** Subscription on `bulu_standard_annual` and a **paid** $149.99 invoice.
- **AC-6: Payment methods that make sense.**
  *Given* the Dashboard has Cards, Link, Apple Pay, Google Pay, PayPal and Cash App Pay enabled (U-task), *when* the form loads in
  test mode, *then* it offers card and Link, plus each enabled method the device and browser support.
  - No payment-method list exists in code (D-7).
- **AC-7: A declined card keeps the customer on the form.**
  *Given* the form, *when* the customer pays with `4000 0000 0000 0002`, *then*:
  - the form shows Stripe's decline message;
  - the browser isn't redirected;
  - the customer can pay again with another card;
  - no active Subscription exists for that attempt.
- **AC-8: The page handles failure and bad links.**
  - *Given* `POST /api/checkout-sessions` fails (503 or network), *when* `/checkout` is shown, *then*:
    - the summary stays;
    - the panel says payment is temporarily unavailable and offers **Try again**, which creates a session and mounts the form.
  - *Given* a bad `/checkout` link (BULU-3 AC-4), *when* it is opened, *then* no session is requested.
- **AC-9: Changing plan starts fresh.**
  *Given* the form for one plan, *when* the customer uses "Change plan" and chooses another plan or interval, *then* `/checkout` shows
  a form for the new choice at its amount. The earlier session isn't reused.
- **AC-10: The keys are right in the bundle.**
  *Given* a production build, *then*:
  - the client bundle contains the `pk_test_` publishable key (BULU-1 AC-5, deferred clause) and no `sk_` or `rk_` key;
  - if the publishable key is missing at build time, the panel shows "Payment is temporarily unavailable" instead of a blank or broken form.
- **AC-11: Live.**
  *Given* the deploy, *when* AC-1, AC-4, AC-5 and AC-7 are repeated on https://bulu-demo.fly.dev, *then* they hold. The session's
  `return_url` starts with `https://bulu-demo.fly.dev/return`.

## Out of scope

- **The `/return` success page and reading the session back (BULU-5).** Until BULU-5 ships, a completed payment lands on the branded
  404. The live URL isn't shared until BULU-5 is deployed.
- The Customer Portal and "Manage subscription" (BULU-6).
- Webhooks and provisioning (D-10). Customer de-duplication, accounts or sign-in (D-5): each checkout creates its own Customer.
- Trials, promotion codes, Stripe Tax, Adaptive Pricing / non-USD (D-7, D-8).
- A payment-method list, `payment_method_types` or `allowed_payment_method_types` in code (D-7).
- Stripe Elements or a custom payment form (D-6). Rate limiting or bot protection on the POST route.
- Dashboard Branding settings (superseded by D-24 for Checkout; the Portal's look is BULU-6's).

## Open questions

- **U1 (wallet domain registration):** the plan checks the docs and adds a manual Dashboard step if registration is needed.
- **U2 (PayPal/Cash App Pay in this account):** found during the U-task.

Neither blocks the spec.

## Decisions (to append to `docs/decisions.md` on approval)

- **D-24: Checkout is branded in code through `branding_settings`.** Each session sets:
  - `background_color` `#0E0B1F`, `button_color` `#FF6B5A`;
  - `border_style` `pill`, `font_family` `inter` (Checkout has no Manrope; Inter is the closest).
  - **Fallback:** if the dark form fails contrast (A4), drop `background_color`.
  - **Why:** CSS can't cross Stripe's iframe. Branding in code is versioned, works on a reviewer's own keys with no Dashboard step,
    and keeps D-20 in one place.
  - **Rejected:** Dashboard Branding (manual, per account); a light form (less seamless).
  - **Amends:** the roadmap's "set Branding colors and logo" manual step.
- **D-25: The server alone decides what is charged.**
  - `POST /api/checkout-sessions` reads only `planId` and `interval`, checks them with `isPlanId`/`isInterval`, and takes the Price
    id from the server's validated catalog (lookup key, active, USD, the plan's own Product: D-9, D-19). It never uses a Price id or
    amount from the client.
  - The session is created with:
    - `mode: 'subscription'` and `ui_mode: 'embedded_page'`;
    - one line item at quantity 1;
    - `return_url` from the request origin;
    - `adaptive_pricing: { enabled: false }` (D-7);
    - no pre-created Customer (Checkout creates it).
  - **Errors:** invalid input → 400 `invalid_plan`; malformed JSON → 400 `invalid_json`; catalog or Stripe failure → 503 `checkout_unavailable`.
  - The response carries only `clientSecret`.
  - **Why:** the trust boundary is one route with one rule, and the catalog cache already proves the Price is the one the page showed.
