# BULU-6: Manage subscription (Customer Portal) — Implementation Plan

Status: Approved (2026-12-07)
Execution tracking: this plan (no OpenSpec)

## Source & derivation

- **Sources:**
  - `ticket.md`.
  - `spec.md`, Approved 2026-12-07: the authority for behaviour and the ACs.
  - `docs/decisions.md`: D-11, D-24, D-25, D-27, D-28, and the new D-29, D-30 and D-31.
- **No `design.md`.** The real choices (where the portal's rules live, proration, what the success page shows) were made and recorded in the spec as D-29 to D-31. What's left is approach, written down below.
- **Stripe sources** (read 2026-12-07):
  - `stripe@23.2.0` types (`BillingPortal/Configurations.d.ts`, `BillingPortal/Sessions.d.ts`, `Subscriptions.d.ts`);
  - docs.stripe.com `customer-management/integrate-customer-portal`, `customer-management/configure-portal`,
    `api/customer_portal/configurations/create`, `billing/subscriptions/prorations`.
- **Open questions, proven live in G3** (each has a fallback):
  - **A1:** an API-created configuration needs no Dashboard default. Fallback: the user saves the default once in the Dashboard (Settings → Billing →
    Customer portal → Save).
  - **A2:** one configuration product can list both its monthly and annual price, so the portal can switch interval.
    - If Stripe rejects that, the seed lists the three products with both prices each, and it fails loudly with Stripe's message.
    - Since this is just the request shape Stripe documents, no code fallback is planned. If it fails, the plan comes back for a change.
  - **A8:** a cancellation at period end may set `cancel_at` instead of `cancel_at_period_end` in newer API versions. The mapping reads both (see below), so either is
    safe.

## Requirements summary

The ACs are in `spec.md`:

| AC | What it covers |
|---|---|
| AC-1 | The seed creates or updates exactly one Bulu portal configuration |
| AC-2 | Manage subscription opens the portal, which returns to the same `/return` |
| AC-3 | Upgrade → an immediate proration invoice |
| AC-4 | A downgrade is scheduled at period end |
| AC-5 | Cancel at period end, with a reason |
| AC-6 | The success page shows the subscription as it is now (current price, period end, cancels on, ended) |
| AC-7 | The API refuses bad, unknown or unsubscribed sessions; 503 when unconfigured |
| AC-8 | An inline error and retry on the page |
| AC-9 | Branded portal (manual) |
| AC-10 | Live |

## Approach

### Seed (D-29): `scripts/seed/portal.ts`, pure and tested, used from `scripts/seed.ts`

- **`desiredPortalConfiguration(priceIds)`** takes the six live Price ids (by lookup key) and returns the `BillingPortal.ConfigurationCreateParams`:
  ```ts
  {
    name: 'Bulu',
    metadata: { app: 'bulu' },
    business_profile: { headline: 'Manage your Bulu subscription' },
    features: {
      customer_update: { enabled: false },
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      subscription_cancel: {
        enabled: true, mode: 'at_period_end', proration_behavior: 'none',
        cancellation_reason: { enabled: true, options: ['too_expensive', 'missing_features', 'switched_service', 'unused', 'other'] },
      },
      subscription_update: {
        enabled: true,
        default_allowed_updates: ['price'],
        proration_behavior: 'always_invoice',                       // D-30
        schedule_at_period_end: { conditions: [{ type: 'decreasing_item_amount' }, { type: 'shortening_interval' }] },
        products: PLAN_IDS.map((plan) => ({ product: productId(plan), prices: [monthlyId, annualId] })),
      },
    },
  }
  ```
- **`portalAction(existing, desired)`** chooses what to do, given the active configurations whose `metadata.app === 'bulu'`:
  - `create` when there are none;
  - `unchanged` when the first one matches on the owned fields: the feature flags, modes, proration, conditions and the product/price set (order-insensitive);
  - otherwise `update` (with the changed fields named).
  - If there are extras, the oldest is kept and the rest are listed in `deactivate`. That keeps "exactly one" true.
- **In `seed.ts`,** after the Products and Prices reconcile:
  - list the prices by lookup key again (a `replacePrice` may have changed ids);
  - `billing_portal.configurations.list({ active: true, limit: 100 })` and filter on `metadata.app`;
  - apply the action and print a row `portal configuration  created|updated|unchanged  <bpc_…>`.
- **README:** a restricted `rk_test_` key now also needs Customer portal write.

### Server: `POST /api/portal-sessions` (AC-2, AC-7), `src/server/portal.ts` plus the route in `index.ts`

- **Body:** `{ sessionId }`. Parsed by `parsePortalRequest(body)`, which reuses `isSessionId`. Malformed → 400 `invalid_session` (no Stripe call).
- **Session:** `checkout.sessions.retrieve(id)` with no expand. A `resource_missing` error → 404 `session_not_found`.
- **Check:** if `status !== 'complete'`, or `payment_status` isn't paid / no_payment_required, or `customer` isn't a string id → 409 `not_subscribed`.
- **Configuration id:** from `findPortalConfiguration()`:
  - a memoized promise of the first active configuration with `metadata.app === 'bulu'`, cleared on failure;
  - none found → throws `PortalNotConfiguredError`, which is logged as "Run `npm run seed` to create the Bulu portal configuration."
- **Portal session:** `billing_portal.sessions.create({ customer, configuration, return_url: `${origin}/return?session_id=${id}` })`. The origin comes from
  `publicOrigin(APP_ORIGIN, …)`, as in D-25; the id has already passed `isSessionId`, so it's URL-safe.
- **Response:** `res.set('Cache-Control', 'no-store')` and `{ url }`, as the shared type `PortalSessionResponse`.
- **Any other failure** → 503 `portal_unavailable`, logged with `logSafeReason`. The portal URL is never logged.

### Server: the live subscription on the success page (AC-6, D-31), `src/server/session-summary.ts`

- **Expand** becomes `['line_items.data.price.product', 'subscription', 'invoice']`, unchanged. The expanded subscription already carries
  `items.data[0].price` (with its `product` as an id), plus `status`, `cancel_at`, `cancel_at_period_end` and `items.data[0].current_period_end`.
  Expanding the item's product would be 5 levels deep, beyond Stripe's limit of 4, so the name comes from the catalog.
- **`toSessionSummary(session, planNames?)`:** the optional `planNames: Partial<Record<PlanId, string>>` comes from `catalog.get()`. That call is
  best-effort: the route catches a catalog failure and passes `{}`, and the names are also on the checkout's own Product.
- **`complete` gains, and changes:**
  - Plan, interval and amount come **from the subscription's current item price**, when the subscription is expanded:
    - `planId` and `interval` via `parseLookupKey`, falling back to the Product id and the recurring interval (the existing `planOf` logic, factored to take a
      `Stripe.Price`);
    - `amount` = that price's `unit_amount` and `currency`;
    - `planName` = `planNames[planId]`, else the checkout Product's name when it's the same plan, else null.
  - Without an expanded subscription, it falls back to today's checkout-based fields (`amount_total`).
  - `subscription: 'active' | 'canceling' | 'ended'`:
    - `ended` when the status is `canceled` or `incomplete_expired`;
    - `canceling` when `cancel_at` is set, or `cancel_at_period_end` is true;
    - otherwise `active`. Unknown or other statuses (past_due, etc.) count as `active` for display. They're out of scope.
  - `cancelDate`: an ISO string from `cancel_at`, else the period end when `cancel_at_period_end`, else null.
  - `nextBillingDate` is null when it's `canceling` or `ended`. The client shows "Cancels on" instead.
  - `receiptUrl` is unchanged: the first invoice (`session.invoice`).
- **Success is still decided by the session alone** (D-27). The subscription only changes what's displayed.

### Shared: `src/shared/plans.ts`

- **`SessionSummary`'s complete variant** gains `subscription: 'active' | 'canceling' | 'ended'` and `cancelDate: string | null`.
- **New:** `PortalSessionResponse { url: string }`.

### Client: `src/client/api.ts`, `src/client/pages/ReturnPage.tsx`, `src/client/styles/app.css`

- **`createPortalSession(sessionId)`** sends the POST and returns the `url`. On a non-2xx response it throws `ApiResponseError`.
- **`Subscribed` view:**
  - **Action row:** **Manage subscription** (`.button`, primary), then Back to Bulu and View receipt (both `.text-link`). Manage subscription moves
    to the left and becomes the primary action.
  - **Click:**
    - the button is disabled with `aria-busy` and the text "Opening…";
    - on success, `window.location.assign(url)`;
    - on failure, an inline `<p role="alert" className="confirmation__error">` with "We couldn't open subscription management. Try again.", and the
      button is enabled again.
  - **Back from the portal via the browser's back button:** a `pageshow` listener with `persisted` resets the busy state, so the button never stays stuck.
  - **Details:**
    - Billing = "$199.99 billed yearly" (now the recurring price);
    - when `canceling`, a "Cancels on <date>" row replaces "Next payment";
    - when `ended`, the `Message` card shows "Your subscription has ended", lead "Pick a plan to subscribe again.", and **See plans**. There's no
      Manage subscription button.
- **Skeleton:** the loading card's single button placeholder stays; the row is the same height.

### Risks

- **Card-update and cancel flows:** these are Stripe's own UI, so verification is visual.
- **A Product deleted in the Dashboard:** this would make `configurations.update` fail. The seed recreates Products first, so it runs in that order.
- **`always_invoice` on a Standard monthly → Premium annual switch:** charges the prorated difference straight away. In test mode the 4242 card pays it.

## Execution instructions

- **Workspace:** C:\Users\ajbir\PersonalProjects\stripe, branch `feature/BULU-6-customer-portal`. It must be clean before `/implement-spec`, so commit the spec, plan and decisions first.
- **Stack:** Vite + React + TS (`src/client`), Express + TS (`src/server`), shared types (`src/shared`), seed scripts (`scripts/`). npm only. No new dependency.
- **Implementation agent:** `plinth-no-java`.
  - Never commit.
  - Stripe test mode only. Make no Stripe calls (the seed is run by the user), never log secrets, and never print portal URLs or emails.
- **Verify with:** `npm run typecheck`, `npm test` (154 today, plus new tests), `npm run build`.
- **Line endings:** files are CRLF; keep them so.

## Task list

| ID | Group | Task | Depends on | Parallel | Owned files | Acceptance (AC-n) | Verify | Agent |
|----|-------|------|------------|----------|-------------|-------------------|--------|-------|
| T1 | G1 | Shared types: `SessionSummary` complete gains `subscription` and `cancelDate`; new `PortalSessionResponse` | — | — | `src/shared/plans.ts` | AC-2, AC-6 | typecheck | plinth-no-java |
| T2 | G1 | `scripts/seed/portal.ts`: `desiredPortalConfiguration` and `portalAction` (create, update, unchanged, deactivate extras), with tests written first: empty → create; matching → unchanged; changed proration or price set → update naming the fields; two configurations → keep oldest and deactivate the rest; price order doesn't matter | T1 | with T4 | `scripts/seed/portal.ts`, `scripts/seed/portal.test.ts` | AC-1 | `npm test` | plinth-no-java |
| T3 | G1 | `scripts/seed.ts`: after the reconcile, re-list prices, list configurations, apply the portal action, print the row. README: the seed now also configures the portal, and an `rk_test_` key needs Customer portal write | T2 | — | `scripts/seed.ts`, `README.md` | AC-1 | typecheck | plinth-no-java |
| T4 | G1 | `src/server/portal.ts`: `parsePortalRequest`, `portalEligibility(session)` (customer id or `not_subscribed`), `findPortalConfiguration` (memoized, metadata filter, `PortalNotConfiguredError`), `portalReturnUrl(origin, id)`. Tests first for the pure parts | T1 | with T2 | `src/server/portal.ts`, `src/server/portal.test.ts` | AC-2, AC-7 | `npm test` | plinth-no-java |
| T5 | G1 | Route `POST /api/portal-sessions` in `index.ts`: 400, 404, 409, 503 and `no-store`, as in Approach; the seed hint in the log | T4 | — | `src/server/index.ts` | AC-2, AC-7 | typecheck; curl locally: `{}` → 400, `cs_test_x` → 404 | plinth-no-java |
| T6 | G1 | `session-summary.ts`: current price, plan and amount from the subscription item; `subscription`, `cancelDate`; `planNames`; factor `planOf` to take a Price. The route passes catalog names best-effort. Tests: switched plan shows the new price, amount and name; `cancel_at` → canceling plus date; `cancel_at_period_end` → canceling plus period end; canceled → ended; subscription not expanded → falls back to checkout fields; success still decided by the session only | T1 | after T5 (both edit `index.ts`) | `src/server/session-summary.ts`, `src/server/session-summary.test.ts`, `src/server/index.ts` | AC-6 | `npm test` | plinth-no-java |
| T7 | G1 | Client: `createPortalSession`; Manage subscription button (busy, error, `pageshow` reset); Cancels on row; ended view; action row order; `.confirmation__error` style | T1, T5, T6 | — | `src/client/api.ts`, `src/client/pages/ReturnPage.tsx`, `src/client/styles/app.css` | AC-2, AC-6, AC-8 | typecheck; build | plinth-no-java |
| T8 | G1 | `docs/architecture.md`: the portal flow (one line in the flow, one in the trust boundary) | T5 | — | `docs/architecture.md` | AC-10 (docs) | read | plinth-no-java |
| U1 | G2 | **User, manual:** after committing G1, run `npm run seed` and confirm the `portal configuration created bpc_…` row. Re-run it and confirm `unchanged` | G1 | — | — | AC-1 | seed output | user (manual) |
| U2 | G2 | **User, manual: Branding.** Stripe Dashboard (test mode) → Settings → Business → Branding: <br>• Brand color `#0E0B1F`<br>• Accent color `#FF6B5A`<br>• Icon and logo: the Bulu mark if you have one, otherwise leave them<br>• Save. Optionally set the Public business name to "Bulu" (Settings → Business → Public details), which the portal header shows | — | — | — | AC-9 | portal look in G3 | user (manual) |
| U3 | G2 | **User, manual:** `fly deploy` | U1 | — | — | AC-10 | `/api/health` | user (manual) |
| V1 | G3 | Live check (Claude in Chrome):<br>• 4242 Standard monthly → success → Manage subscription opens the portal, branded, listing Standard;<br>• switch to Premium annual → back to `/return` shows Bulu Premium · $199.99 billed yearly, and the Dashboard shows the proration invoice paid (read-only API probe);<br>• pick Basic monthly → scheduled at period end;<br>• cancel with a reason → back on the page shows Cancels on <date>;<br>• API 400/404/409 with curl;<br>• simulated 503 → inline error and retry;<br>• 375 px | U1–U3 | — | `docs/stories/BULU-6/progress.md`, `screenshots/` | AC-2…AC-10 | evidence logged | Claude (main) |

All ACs are covered: AC-1 by T2, T3 and U1; AC-2 by T4, T5, T7 and V1; AC-3, AC-4 and AC-5 by T2's config and V1; AC-6 by T6, T7 and V1; AC-7 by T4, T5 and V1; AC-8 by T7 and V1; AC-9 by U2 and V1; AC-10 by V1. None is uncovered.

## File checklist

- `src/shared/plans.ts` (modified)
- `scripts/seed/portal.ts`, `scripts/seed/portal.test.ts` (new)
- `scripts/seed.ts`, `README.md` (modified)
- `src/server/portal.ts`, `src/server/portal.test.ts` (new)
- `src/server/index.ts`, `src/server/session-summary.ts`, `src/server/session-summary.test.ts` (modified)
- `src/client/api.ts`, `src/client/pages/ReturnPage.tsx`, `src/client/styles/app.css` (modified)
- `docs/architecture.md` (modified)
- `docs/stories/BULU-6/progress.md`, `docs/stories/BULU-6/screenshots/*` (G3)

## Verification

- **G1:**
  - `npm run typecheck`, `npm test` (all old tests and the new ones), `npm run build`;
  - no Stripe calls from the agent;
  - `git diff --stat` matches the file checklist.
- **G2:** the seed output shows one portal configuration, then `unchanged` on re-run; the deploy is healthy.
- **G3:** V1 evidence for each AC is logged in `progress.md`, with screenshots `portal-live.jpg`, `switched-live.jpg` and `cancels-live.jpg`.
- **Final:** `/story-check BULU-6`, then `/code-review`, then `/story-pr BULU-6`.

## Notes / risks / future slices

- **Estimate:** about 35–45 min of agent time for G1, 5 min of user time for G2, 15 min for G3. That's slightly over the roadmap's 20m, because D-31 adds the live summary.
- **Not built** (spec Out of scope):
  - reacting to changes with webhooks;
  - showing a scheduled downgrade's future plan on Bulu's page (the portal shows it);
  - reactivation in Bulu's UI;
  - updating customer details.
- **With more time:**
  - a "Changes to Basic on <date>" line, read from the subscription schedule;
  - portal access via the portal's own login link instead of the session id (removes the D-11 trade-off).
