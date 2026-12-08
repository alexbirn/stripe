# BULU-4: ticket

## Story text (verbatim, as given to /story-start)

```text
BULU-4
```

## Roadmap entry (`docs/roadmap.md`, M2)

## BULU-4 · Embedded Checkout · 40m

As a subscriber who chose a plan, I want to pay without leaving Bulu, using a payment method I already use, so that
signing up is fast and trustworthy.

- `POST /api/checkout-sessions {planId, interval}` → validate → resolve price → `mode: subscription`,
  `ui_mode: embedded_page`, `return_url` with `{CHECKOUT_SESSION_ID}`. Rejects unknown plans and intervals (400).
- `/checkout` page: order summary and `<EmbeddedCheckout/>`; a "change plan" link back.
- Dashboard (manual): enable Cards, Apple Pay, Google Pay, Link, PayPal, Cash App Pay; set Branding colors and logo.
- vitest: catalog validation and the plan → lookup key mapping.
- Done when: a 4242 card completes payment in the embedded form; a tampered request is rejected; the live bundle contains the
  `pk_test_` key (the AC-5 clause deferred from BULU-1).
