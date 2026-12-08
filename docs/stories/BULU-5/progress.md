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

## Next

`/story-plan BULU-5`.
