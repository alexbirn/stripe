# Architecture

Status: **Approved** (2026-12-06), brought up to date 2026-12-08 (BULU-7). Decisions referenced as D-n live in `docs/decisions.md`.
Stripe facts checked against docs.stripe.com on 2026-12-06 (build-subscriptions embedded and hosted guides,
Checkout Sessions create reference, payment-method support, Customer Portal integration).

## Shape

One fly.io app running one Node process. Express handles four small `/api` routes that need the secret key, and in
production it serves the built React app. **Stripe is the system of record** (D-5): there's no database, no auth and no
webhooks in scope. The Stripe Dashboard is the "all users" admin view shown during the meeting.

```mermaid
flowchart LR
  B[Browser<br/>React + Stripe.js<br/>pk_test only] -->|/api/*| S[Express<br/>sk_test only]
  B -->|EmbeddedCheckout iframe| SC[Stripe Checkout]
  S -->|Prices, Checkout Sessions,<br/>Portal Sessions| API[Stripe API]
  D[Stripe Dashboard<br/>customers, subs, invoices] -.demo admin view.-> API
  subgraph fly.io app
    S
  end
```

## Main flow

```mermaid
sequenceDiagram
  actor C as Customer
  participant UI as React (Bulu)
  participant SV as Express
  participant ST as Stripe

  C->>UI: open /
  UI->>SV: GET /api/plans
  SV->>ST: prices.list(lookup_keys: 6 keys, expand product)
  SV-->>UI: 3 plans × {monthly, annual} with real amounts
  C->>UI: choose plan + interval, "Subscribe"
  UI->>SV: POST /api/checkout-sessions {planId, interval}
  SV->>SV: validate against catalog → lookup_key → price id
  SV->>ST: checkout.sessions.create(mode: subscription,<br/>ui_mode: embedded_page, return_url: /return?session_id={CHECKOUT_SESSION_ID})
  SV-->>UI: client_secret
  UI->>ST: <EmbeddedCheckout/> mounts with client_secret
  C->>ST: pays (card, Apple/Google Pay, Link, Cash App Pay…; D-26)
  ST-->>UI: redirect to /return?session_id=cs_…
  UI->>SV: GET /api/checkout-sessions/:id
  SV->>ST: checkout.sessions.retrieve(id, expand line_items, subscription, invoice)
  SV-->>UI: {state, plan, interval, amount, email, next billing date}, from the live subscription (D-31)
  alt state = complete
    UI-->>C: success page
  else state = open
    UI-->>C: back to checkout (payment didn't complete)
  end
  C->>UI: "Manage subscription"
  UI->>SV: POST /api/portal-sessions {sessionId}
  SV->>ST: billing_portal.sessions.create(customer from session)
  SV-->>UI: portal url → redirect
  C->>ST: switch plan (upgrades charged now, downgrades at period end, D-30) or cancel at period end
  ST-->>UI: portal (Bulu configuration, D-29) returns to /return?session_id=cs_…, which shows the subscription as it is now (D-31)
```

## Client (`src/client`)

| Route | Purpose |
|---|---|
| `/` | Landing + plan picker: 3 plan cards and a monthly/annual toggle that shows the annual saving. |
| `/checkout?plan=…&interval=…` | Order summary next to `<EmbeddedCheckout/>` (`@stripe/react-stripe-js`). |
| `/return?session_id=…` | Reads the real session state, then shows success, retry, or an error. Has the "Manage subscription" button. |
| any other path | Not found, with a way back to the plans. |

- Dependencies: `@stripe/stripe-js`, `@stripe/react-stripe-js`, `react-router` (three routes and deep-linkable URLs).
- Styling: hand-written CSS with design tokens (CSS variables) and an original Bulu look. Embedded Checkout picks up the
  brand through Dashboard **Branding** settings so it matches. No UI kit (craft is judged; a kit looks generic).

## Server (`src/server`)

| Route | Does | Notes |
|---|---|---|
| `GET /api/plans` | Catalog: plan copy **and** amounts read from Stripe Products and Prices by lookup key (D-16); `src/shared/plans.ts` only gives ids and display order | Cached in memory for 5 minutes; a stale copy is served if Stripe fails (D-18) |
| `POST /api/checkout-sessions` | Validates `{planId, interval}`, resolves the lookup key to a Price, creates an embedded subscription session | Client never sends an amount or Price ID |
| `GET /api/checkout-sessions/:id` | Retrieves the session and returns only what the success page needs. Success means `complete` and paid (D-27); plan, billing and dates come from the live subscription, so a portal change shows on return (D-31) | Never returns raw Stripe objects; uncached (D-28) |
| `POST /api/portal-sessions` | Creates a Customer Portal session for the customer on that Checkout Session, with the seeded Bulu configuration | D-11, D-29 |
| `GET /api/health` | fly.io health check | exists |

- Stripe Node SDK v23. The API version is pinned explicitly in the client constructor.
- Errors: Stripe errors are logged server-side and mapped to a small `{error: {code, message}}` shape. The UI has copy for each.
- Tests: `vitest` unit tests, mostly on the trust boundary (catalog validation, plan → lookup key, response and session-summary
  mapping, portal eligibility), plus the client's money, saving and date helpers.

## Catalog (Stripe, seeded from `scripts/catalog.ts`)

3 Products × 2 recurring Prices, addressed by **lookup keys** (D-9), such as `bulu_standard_monthly`. A reproducible
`npm run seed` script creates or updates them idempotently in any test account, so a reviewer can run the demo on
their own keys. The seed also creates or updates the one Bulu Customer Portal configuration (switch between the six
prices, update the card, cancel at period end; D-29, D-30). After seeding, Stripe is the source of truth for copy and
amounts (D-16). The seeded lineup:

| Plan | Pitch | Monthly | Annual (≈2 months free) |
|---|---|---|---|
| Basic | Full library, with ads, 1 screen | $8.99 | $89.99 |
| Standard | Ad-free, 2 screens, HD | $14.99 | $149.99 |
| Premium | Ad-free, 4 screens, 4K + downloads | $19.99 | $199.99 |

## Payment methods (D-7, D-26)

Dashboard-managed: no `payment_method_types` and no `allowed_payment_method_types` in code. Enabled in test mode: Cards
(with Apple Pay and Google Pay on supporting devices), Link (including its instant Bank payments), Cash App Pay, Klarna and Amazon Pay.
PayPal wasn't available to the account. Delayed methods such as ACH Direct Debit stay off: a streaming signup needs instant access.
Embedded Checkout needs the site's domain registered under Payment method domains for Apple Pay and Google Pay. Demo point:
turning on a method needs no deploy.

## Security

- `STRIPE_SECRET_KEY` only in `src/server` and in fly secrets. The client gets only `VITE_STRIPE_PUBLISHABLE_KEY` at build time.
- The trust boundary is `POST /api/checkout-sessions`: only `planId` and `interval` are read and validated, and the Price comes from the
  server's catalog. A Price ID, amount or quantity in the body is ignored (D-25).
- The success page shows server-retrieved state, never query-string claims.
- Portal access via `session_id` is an accepted demo trade-off (D-11).
- `POST /api/portal-sessions` reads only `sessionId`: the customer comes from a complete, paid session, the configuration from the seed's
  `app: bulu` tag, and the return URL from `APP_ORIGIN` (D-11, D-29). The portal URL is never logged.

## Deployment (fly.io)

A multi-stage Dockerfile runs `npm ci`, builds the client with `VITE_STRIPE_PUBLISHABLE_KEY` as a build arg, then compiles the
server. The runtime image runs `node dist/server/index.js` with `NODE_ENV=production`. `fly.toml` defines the HTTP service,
a `/api/health` check, and one always-on Machine in `iad` (`auto_stop_machines = "off"`, `min_machines_running = 1`; D-14), so reviewers never hit a cold start. Secrets are
set with `fly secrets set STRIPE_SECRET_KEY=…`. `return_url` uses `APP_ORIGIN` (set in `fly.toml`) in production, never the client-controlled `Host` header, and falls back to
the request origin in local dev (D-25).

## Deliberately not built (feeds "what I'd do with more time")

Accounts/auth plus a database synced by webhooks (the D-5 alternative). Webhook-driven access provisioning
(`checkout.session.completed`, `customer.subscription.*`, `invoice.payment_failed`). Free trials. Promotion codes.
Stripe Tax. Adaptive Pricing / international methods (SEPA, Bacs). A "behind the scenes" demo panel. End-to-end tests
(Playwright) in CI. Accounts v2 customer objects.
