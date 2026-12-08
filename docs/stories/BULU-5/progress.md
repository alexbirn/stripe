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

## Next

User: review locally, commit G1, `fly deploy`. Then G3 (T5) in the main session.
