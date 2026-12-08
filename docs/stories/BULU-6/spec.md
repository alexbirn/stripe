# BULU-6: Manage subscription (Customer Portal) — Functional Specification

Status: Approved (2026-12-07)
Date: 2026-12-07 · Estimate: 20m (+15m for the live success page) · Roadmap: M3 · Decisions: D-5, D-8, D-11, D-19, D-25, D-27, D-28 (+ new D-29, D-30, D-31 below)

## Summary

The success page gains **Manage subscription**:
- `POST /api/portal-sessions {sessionId}` checks that the Checkout Session is complete, then opens Stripe's **Customer Portal** for its
  customer (D-11) and redirects there.
- In the portal the subscriber can switch between the six Bulu prices, update their card, see invoices, or cancel at period end.
- The portal's rules live in code: `npm run seed` creates or updates a Bulu portal configuration.
- Upgrades are charged the prorated difference immediately; downgrades wait for the end of the period.
- The portal returns to the success page, which now shows the subscription **as it is now** (plan, price, next payment, or
  "Cancels on …"), so a switch is visible straight away.

## User story

As a **subscriber**, I want to switch plans, update my card or cancel, so that I stay in control without contacting support.

## Framing (021)

- **Problem:** after subscribing there's no way to change anything. The success page is a dead end, and D-8 chose the Portal as the one extra.
- **Current state:**
  - `/return` reads the Checkout Session and shows what was bought at checkout.
  - There's no portal endpoint or portal configuration.
  - The account's portal settings are untouched.
- **Desired state:**
  - one click from the success page into a portal that offers only Bulu's six prices, with Bulu's branding;
  - changes show up on the success page and in the Dashboard straight away.
- **Stakeholders:** subscribers; the meeting (the subscription lifecycle in the Dashboard: a plan switch with a proration invoice, a pending
  cancellation); reviewers (security of the session-id link, D-11).
- **Success:** the roadmap's "done when": from the success page, switch Standard monthly → Premium annual and see it in the Dashboard. Plus the ACs below,
  live.

## Assumptions & unknowns (023)

| # | Item | Type | Impact if wrong | Confidence | Validation |
|---|---|---|---|---|---|
| A1 | `billing_portal.sessions.create({ customer, return_url, configuration })` opens the portal with an API-created configuration; no Dashboard default is needed | Assumption | High | Medium: docs say the portal "uses the default configuration otherwise", but don't state that a Dashboard default is optional (docs.stripe.com/customer-management/integrate-customer-portal) | Plan: create the config with the seed, then open a session live. **Fallback:** save the default once in the Dashboard |
| A2 | A configuration can list up to 10 products, each with several price ids; one product may list its monthly and yearly price, and switching interval is supported | Assumption | High | Medium-high (API ref: "up to 10 products"; `shortening_interval` condition exists; docs.stripe.com/api/customer_portal/configurations/create) | AC-3 live |
| A3 | `proration_behavior: 'always_invoice'` invoices the prorated difference immediately on upgrade; `schedule_at_period_end.conditions` `decreasing_item_amount` and `shortening_interval` defer downgrades | Assumption | Medium | Medium-high (docs.stripe.com/billing/subscriptions/prorations; SDK types) | AC-3, AC-4 live |
| A4 | `subscription_cancel` `mode: 'at_period_end'` with `cancellation_reason.enabled` | Assumption | Low | **Verified** (API ref) | AC-5 |
| A5 | The portal's colors and logo come only from Dashboard → Branding; configurations have no branding fields | Assumption | Low | **Verified** (docs.stripe.com/customer-management/configure-portal) | U-task |
| A6 | A configuration can carry `metadata` and `name`, so the seed can find and update "the Bulu one" idempotently | Assumption | Low | **Verified** (SDK types) | Seed re-run |
| A7 | The live subscription's price, plan and period end can be read from the session retrieve that `/return` already makes (`expand: subscription`) | Assumption | Medium | High (subscription items carry their `price`; the Product name is one level too deep to expand, so the name comes from the server's catalog) | Unit tests |
| U1 | How long a portal session URL stays valid | Unknown | Low | — | The client redirects immediately; it never stores the URL |

## Context (024)

- **Flow:**
  1. On `/return` (complete), the subscriber clicks **Manage subscription**.
  2. The client sends `POST /api/portal-sessions {sessionId}`.
  3. The server checks the id, retrieves the session (must be `complete` with a customer), and finds the Bulu portal configuration.
  4. It calls `billing_portal.sessions.create({ customer, configuration, return_url: APP_ORIGIN/return?session_id=… })` and returns `{ url }`.
  5. The browser goes to the portal on billing.stripe.com.
  6. The subscriber makes changes, then follows the return link back to `/return`, which shows the live state.
- **Systems:**
  - Express: a new POST route; the session summary is extended.
  - Seed script: the portal configuration.
  - Stripe: Billing Portal configurations and sessions, Subscriptions, Invoices.
  - Dashboard: Branding (manual).
  - fly: `APP_ORIGIN` (already set).
- **Ownership:** the portal UI is Stripe's. Its rules come from our seed, and its look comes from the account's Branding.

## Quality attributes (025), prioritized

1. **Correctness and trust:**
   - the portal only ever offers Bulu's six prices;
   - upgrade money is visible (a proration invoice);
   - the success page never shows a stale plan after a change.
2. **Security:**
   - the server alone decides the customer (from a complete session) and the return URL (`APP_ORIGIN`);
   - the client sends only the session id;
   - the portal URL isn't logged.
   - **Accepted:** whoever holds the session link can open that portal (D-11), which the note calls out.
3. **Craft:**
   - the button sits in the reserved action row;
   - a busy state while the portal opens, and an inline error with retry;
   - the portal is branded (U-task);
   - the return lands on an accurate page.
4. **Changeability:** the portal rules are versioned in the seed and re-runnable; Branding is a Dashboard setting.

## Acceptance criteria (058)

- **AC-1: The seed configures the portal.** *Given* `npm run seed` with a test key, *then* exactly one portal configuration with metadata
  `app: bulu` exists and is active, and re-running it reports "unchanged" or "updated" (never a duplicate). The configuration has:
  - subscription update on, allowing price changes between all six Bulu prices (3 products × monthly/annual), `always_invoice`,
    and downgrades (lower amount or shorter interval) scheduled at period end;
  - payment method update on; invoice history on;
  - cancel on, at period end, with a reason prompt.
- **AC-2: Manage subscription opens the portal.** *Given* `/return` for a complete session, *when* the subscriber clicks **Manage
  subscription**, *then* the button shows a busy state and the browser goes to Stripe's Customer Portal for that session's customer. The portal
  lists the current Bulu plan, and its return link goes back to `<APP_ORIGIN>/return?session_id=<same id>`.
- **AC-3: Upgrade, as the roadmap's "done when".** *Given* a Standard monthly subscription, *when* the subscriber switches to Premium annual in the
  portal, *then* the Dashboard shows the subscription on `bulu_premium_annual`, and a paid invoice for the prorated difference is created immediately.
- **AC-4: Downgrade waits.** *Given* a Premium annual subscription, *when* the subscriber picks a cheaper or monthly price, *then* the portal
  schedules the change for the end of the current period (no refund now), and the Dashboard shows the scheduled update.
- **AC-5: Cancel at period end.** *Given* an active subscription, *when* the subscriber cancels in the portal, *then* the portal asks for a reason,
  the subscription stays active until the period ends, and `cancel_at_period_end` is true.
- **AC-6: The success page shows the subscription as it is now.** *Given* a change made in the portal, *when* the subscriber returns to
  `/return?session_id=…`, *then*:
  - Plan and Billing show the **current** price (e.g. "Bulu Premium · $199.99 billed yearly"), and Next payment shows the current period end;
  - after a cancellation, "Next payment" is replaced by "Cancels on <date>";
  - if the subscription has ended, the page says so and offers **See plans**, not Manage subscription;
  - the receipt link stays on the first invoice;
  - a refresh is stable.
- **AC-7: The API refuses what it shouldn't open.**
  - A malformed id → 400 `invalid_session`.
  - An unknown id → 404 `session_not_found`.
  - A session that isn't complete or has no customer → 409 `not_subscribed`.
  - Stripe failure, or no Bulu portal configuration (seed not run) → 503 `portal_unavailable`, logged with a hint to run the seed.
  - The response to a success is exactly `{ "url": "https://billing.stripe.com/…" }`, with `Cache-Control: no-store`.
- **AC-8: Failure on the page.** *Given* the portal request fails, *then* the success card stays, an inline message says "We couldn't open
  subscription management. Try again.", and the button works again.
- **AC-9: Branded portal (manual).** *Given* the Dashboard Branding step is done, *then* the portal shows Bulu's colors and icon.
- **AC-10: Live.** *Given* the deploy and a live 4242 subscription, AC-2…AC-6 and AC-8 hold on https://bulu-demo.fly.dev.

## Out of scope

- Accounts, sign-in or a separate "My account" page (D-5). Portal access by email login (the portal's own login page feature).
- Webhooks to react to portal changes (D-10). The page reads the live state instead.
- Customer details updates in the portal (email, address), promotion codes, quantity changes, and pausing.
- Reactivating a canceled subscription in Bulu's UI (the portal's own "renew" covers at-period-end cancellations).
- Portal per-configuration branding (not offered by Stripe; Dashboard Branding instead).

## Open questions

- A1 (does an API configuration remove the need for a Dashboard default?) and A2 (both intervals of one product in one config) are proven live
  in G3. The plan writes down the fallback.
- ~~Branch base~~ **Resolved:** `Develop` was fast-forwarded to `main` (5c1b3fa), then the branch was cut from `Develop` (D-15).

## Decisions (to append to `docs/decisions.md` on approval)

- **D-29: The portal's rules are configured in code by the seed.**
  - `npm run seed` creates or updates one billing-portal configuration with metadata `app: bulu`:
    - price switching among the six Bulu prices;
    - card update and invoice history;
    - cancel at period end with a reason.
  - The server finds it by that metadata (cached) and passes its id to every portal session.
  - **Why:** versioned and reproducible on a reviewer's keys, like D-24.
  - **Rejected:** Dashboard-only configuration (manual, per account).
  - The portal's colors and logo are the one manual step: Dashboard → Branding (Stripe offers no API for them).
- **D-30: Upgrades are charged now; downgrades wait for period end.**
  - `proration_behavior: 'always_invoice'`.
  - `schedule_at_period_end` on `decreasing_item_amount` and `shortening_interval`.
  - **Why:** a switch produces a visible, correct invoice immediately (a demo point), and nobody is refunded mid-term.
- **D-31: The success page shows the subscription as it is now.**
  - `/return` keeps checkout's truth for *whether* payment went through (D-27). For a complete session, Plan, Billing and Next payment come from the live
    subscription's current price and period: the amount is the recurring price, not `amount_total`. "Cancels on <date>" replaces Next payment when
    `cancel_at_period_end`, and an ended subscription says so.
  - The portal returns there.
  - **Why:** after a portal change, a page that shows the checkout-time plan would be wrong.
  - Also resolves BULU-5 review note 5 (Billing showed the first payment rather than the recurring price).
