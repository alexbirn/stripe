# BULU-5: Verified success page — Functional Specification

Status: Approved (2026-12-07)
Date: 2026-12-07 · Estimate: 30m · Roadmap: M2 (the brief's requirements are met here) · Decisions: D-5, D-10, D-11, D-16, D-18, D-25 (+ new D-27, D-28 below)

## Summary

When Embedded Checkout finishes, Stripe redirects to `/return?session_id=cs_…` (BULU-4).

- `GET /api/checkout-sessions/:id` retrieves that Checkout Session from Stripe and returns a small, safe summary.
- `/return` shows one of:
  - a confirmation (plan, interval, amount paid, email, next billing date and a link to Stripe's hosted receipt);
  - a "payment not finished" state with a way back to checkout;
  - a friendly error.

Success is shown **only** when Stripe says the session is complete and paid, never because of the redirect itself. This
completes the brief: "a customer can pick a plan, subscribe, and see a success page showing the payment went through".

## User story

As a **new subscriber**, I want clear confirmation of what I subscribed to and when I'll next be charged, so that I trust
the payment went through.

## Framing (021)

- **Problem:** a completed payment currently lands on the 404, so the brief's last requirement is unmet. The live URL can't be shared yet.
- **Current state:**
  - `return_url` = `<APP_ORIGIN>/return?session_id={CHECKOUT_SESSION_ID}`.
  - No `/return` route.
  - No way to read a session back.
- **Desired state:**
  - `/return` reflects the real Stripe state on every load (refresh-stable).
  - A paid subscription shows exactly what Stripe charged and when it renews.
  - Anything else never looks like success.
- **Stakeholders:** subscribers; reviewers (the brief's "done when"); BULU-6 (adds "Manage subscription" to this page, via the
  same session id, D-11).
- **Success:** the ACs pass locally and on https://bulu-demo.fly.dev after a real 4242 test payment.

## Assumptions & unknowns (023)

| # | Item | Type | Impact if wrong | Confidence | Validation |
|---|---|---|---|---|---|
| A1 | `checkout.sessions.retrieve(id)` gives `status` (`open`/`complete`/`expired`) and `payment_status` (`paid`/`unpaid`/`no_payment_required`). Embedded return pages branch on `status`; Stripe's guide says to remount Checkout when it's `open` | Assumption | High | **Verified** (`stripe@23.2.0` types; docs.stripe.com/payments/checkout/build-subscriptions, embedded-page variant, read 2026-12-06/07) | AC-1, AC-3 |
| A2 | In the pinned API version (`2026-11-18.endive`) the period end is on the **subscription item** (`items.data[0].current_period_end`), not on the Subscription | Assumption | Medium (wrong renewal date) | **Verified** (SDK types: `SubscriptionItem.current_period_end`; `Subscription` has none) | AC-2 |
| A3 | The first invoice's `hosted_invoice_url` is a public Stripe page that serves as the receipt. The session's `invoice` field is set for subscription sessions | Assumption | Low | Medium (SDK has `Invoice.hosted_invoice_url`; whether `session.invoice` is set in subscription mode is checked in the plan, with `subscription.latest_invoice` as the fallback) | AC-2 |
| A4 | `status: complete` with `payment_status: unpaid` only happens with delayed methods. None are enabled (D-26), but the page must still not call it success | Assumption | Medium | High | Unit test |
| A5 | Expanding `line_items`, `subscription` and `invoice` in one retrieve is fast enough (~300–600 ms) not to need caching | Assumption | Low | High | Live check |
| U1 | Whether Stripe returns `resource_missing` (404) for a well-formed but unknown `cs_test_…` id | Unknown | Low | — | Plan or smoke |

## Context (024)

- **Flow:**
  1. Stripe redirects to `/return?session_id=cs_…`.
  2. The client sends `GET /api/checkout-sessions/:id`.
  3. The server checks the id format and calls `checkout.sessions.retrieve` (expand: line items' price and product, subscription, invoice).
  4. It maps the result to a summary.
  5. The client renders the success, processing, open, expired or error state.
- **Systems:**
  - React client: the new `/return` route.
  - Express server: the new GET route, reusing `getStripe`, `sendError` and `logSafeReason`.
  - Stripe: Checkout Session, Subscription, Invoice and Product names.
  - fly.io: unchanged.
- **Plan identity:** the line item's Price lookup key (`bulu_<plan>_<interval>`) is parsed with the shared guards, so `open` can send the visitor back to
  `/checkout?plan&interval`. The display name comes from the Stripe Product (D-16: no copy in shared).
- **Downstream:** BULU-6 adds the "Manage subscription" button to the success state.

## Quality attributes (025), prioritized

1. **Truthfulness:**
   - success only when `complete` and paid;
   - every number on the page comes from Stripe at request time;
   - refresh is idempotent.
2. **Privacy and security:**
   - the response has only the listed fields: no customer id, payment method, client secret or raw Stripe objects;
   - `Cache-Control: no-store`;
   - the id format is checked before any Stripe call;
   - errors are logged without secrets.
   - **Accepted:** whoever has the URL can see the email and plan (D-11, test-mode demo).
3. **Craft:**
   - a calm, clear confirmation in Bulu's style;
   - a loading placeholder (no flash of the wrong state);
   - each non-success state has one obvious next step;
   - works at 375 px; correct heading and focus order.
4. **Resilience:** a Stripe failure gives a 503 and a "couldn't confirm right now" message with Try again. It never shows success and never says the payment failed.

## Acceptance criteria (058)

- **AC-1: The API summarizes a paid session.**
  *Given* a session completed with `4242 4242 4242 4242` for Standard annual, *when* the client sends `GET /api/checkout-sessions/<id>`, *then* the response is 200
  with `Cache-Control: no-store` and exactly:
  ```json
  { "state": "complete", "planId": "standard", "planName": "Bulu Standard", "interval": "annual",
    "amount": { "amount": 14999, "currency": "usd" }, "email": "…", "nextBillingDate": "<ISO date>", "receiptUrl": "https://…" }
  ```
  - `nextBillingDate` is the subscription item's period end.
  - `receiptUrl` is the first invoice's hosted page.
- **AC-2: The success page confirms the subscription.**
  *Given* the redirect after a 4242 payment, *when* `/return` loads, *then* it shows:
  - "You're subscribed" with the plan name;
  - "$149.99 billed yearly" (or "$X billed monthly");
  - the email;
  - "Next payment on <Month D, YYYY>";
  - a **View receipt** link that opens Stripe's hosted invoice in a new tab;
  - a link back to Bulu's home.

  Refreshing shows the same content.
- **AC-3: An unfinished payment never looks like success.**
  *Given* a session whose `status` is `open` (e.g. the customer left a redirect-based method, or only a declined card was tried),
  *when* `/return?session_id=<id>` loads, *then*:
  - the page says the payment wasn't completed and that nothing was charged;
  - it offers **Return to checkout**, which goes to `/checkout?plan=<plan>&interval=<interval>` (a new session).
- **AC-4: An expired session.** *Given* a session with `status: expired`, *then* the page says the checkout expired and offers **See plans**.
- **AC-5: Paid-pending is not success.** *Given* a session that is `complete` but `payment_status: unpaid`, *then* the API returns
  `state: "processing"`. The page says the payment is processing, shows no success heading, and shows no receipt.
- **AC-6: Bad or unknown ids.**
  - *Given* `/return` with no `session_id`, or a malformed one (not `cs_test_…`/`cs_live_…` with letters and digits), *then* the page shows
    "We couldn't find that checkout" with **See plans**, and no API call is made for a missing id.
  - *When* the API receives a malformed id, *then* it returns 400 `invalid_session` without calling Stripe.
  - *When* the API receives a well-formed id that doesn't exist, *then* it returns 404 `session_not_found`, and the page shows the same message.
- **AC-7: Stripe unavailable.** *Given* Stripe fails or times out, *then* the API returns 503 `confirmation_unavailable` (logged
  without secrets). The page says "We couldn't confirm your subscription right now. If you completed payment, it's safe with
  Stripe. Try again in a moment." with **Try again** (copy amended 2026-12-07 after code review: the old wording claimed an outcome
  nobody had verified). It never shows success or failure.
- **AC-8: Loading.** *Given* the API hasn't answered yet, *then* `/return` shows a neutral loading state (a screen-reader status
  "Confirming your subscription…") and never briefly shows another state.
- **AC-9: A declined card never shows success.** *Given* a payment attempt with `4000 0000 0000 0002` only, *when* that session's
  `/return` URL is opened directly, *then* AC-3 applies (`open`, not success).
- **AC-10: Live, and the brief is met.** *Given* the deploy, *when* a 4242 payment is made on https://bulu-demo.fly.dev, *then* AC-1, AC-2 and AC-3
  hold. The README no longer says a payment ends on the 404.

## Out of scope

- "Manage subscription" / Customer Portal (BULU-6).
- Webhooks, provisioning, emails (D-10; test mode sends no receipts).
- Accounts or sign-in, a subscription list, or showing payment-method details (D-5).
- Resuming the *same* open session in place. "Return to checkout" starts a new session, which is simpler and never double-charges.
- Confetti or animation beyond the existing styles. Caching session lookups.

## Open questions

- A3 (`session.invoice` vs `subscription.latest_invoice` for the receipt) and U1 (the unknown-id error): both are settled in `/story-plan` from the SDK and docs. Neither blocks the spec.

## Decisions (to append to `docs/decisions.md` on approval)

- **D-27: Success means Stripe says `complete` and paid.**
  - **State mapping:** `GET /api/checkout-sessions/:id` maps the session to one `state`:
    - `complete` when `status === 'complete'` and `payment_status` is `paid` or `no_payment_required`;
    - `processing` when it's complete but unpaid;
    - `open`;
    - `expired`.
  - Only `complete` carries receipt and renewal details.
  - The renewal date is the subscription item's `current_period_end` (the pinned API keeps it there).
  - The receipt is the first invoice's `hosted_invoice_url`.
  - **Why:** the brief asks for a page "showing the payment went through", and CLAUDE.md requires real session state. A redirect alone proves nothing.
- **D-28: The session lookup is narrow and uncached.**
  - The id must match `^cs_(test|live)_[A-Za-z0-9]+$` before Stripe is called.
  - **Errors:** 400 `invalid_session`, 404 `session_not_found`, 503 `confirmation_unavailable`.
  - **Response:** the fixed summary only, with `Cache-Control: no-store`.
  - Whoever holds the `session_id` URL can see the plan and email (accepted with D-11 for a test-mode demo; in production this sits behind sign-in).
  - **Why:** the smallest surface that serves the page; a malformed id costs no Stripe call.
