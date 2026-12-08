# Decision log

Short records of judgment calls: what we chose, what we didn't, and why. The brief says decisions are
what's evaluated, so this log feeds the submission note. Add an entry whenever a choice could
reasonably have gone the other way. Bigger decisions can get a full ADR in `docs/adr/`.

Format: `D-n · date · status` → Decision / Alternatives / Why.

---

## D-1 · 2026-12-06 · Accepted: React SPA + a minimal Express server, not frontend-only

- **Decision:** Vite + React for the UI; a small Express server with only the routes that need the
  Stripe secret key (create Checkout Session, read session status, webhook). In production, Express
  also serves the built client, so it's one process and one fly.io app.
- **Alternatives:** frontend-only (rejected: the brief requires the Checkout Sessions API, and
  sessions must be created server-side with the secret key; client-only Checkout is gone). Next.js
  (rejected: adds SSR/framework surface the demo doesn't need). Serverless functions (poor fit with fly.io).
- **Why:** this is the smallest architecture that satisfies the brief securely.

## D-2 · 2026-12-06 · Accepted: TypeScript end to end

- **Why:** typed Stripe SDK objects, and the plan catalog's shape can be shared by client and server (`src/shared/`).

## D-3 · 2026-12-06 · Accepted: Commit the story workflow artifacts

- **Decision:** specs, plans and progress logs for each story live in `docs/stories/` and are committed.
- **Why:** they're direct evidence for the note's "how you used AI" section: spec → plan → agent implementation → check.

## D-4 · 2026-12-06 · Accepted: Host on fly.io

- **Why:** familiar platform. A single Docker image runs the Express server. Secrets are set with `fly secrets set`.

## D-5 · 2026-12-06 · Accepted: No database or auth; Stripe is the system of record

- **Decision:** Stripe owns Customers and Subscriptions. "My account" means the Customer Portal (D-8). The "monitor
  all users" view is the **Stripe Dashboard**, shown live in the meeting.
- **Alternatives:** SQLite with email sign-in, synced by webhooks, plus an admin page (~1.5–2h, and sync bugs to own).
  Hosted Postgres with auth (far over budget).
- **Why:** the pitch to a subscription business is that they don't have to build billing state, a customer
  admin or self-service. Building them would argue against the demo's own point. Listed under "with more time".

## D-6 · 2026-12-06 · Accepted: Embedded Checkout (`ui_mode: 'embedded_page'`)

- **Alternatives:** hosted (least code, but the customer leaves Bulu); Elements (most control, most work and surface to polish).
- **Why:** a streaming signup should feel like one product. Stripe still owns the payment form, wallets, 3DS and
  payment-method logic. It costs about 30 minutes more than hosted. Uses `return_url` (`success_url`/`cancel_url` aren't allowed in embedded mode).

## D-7 · 2026-12-06 · Accepted: US/USD customers; payment methods managed in the Dashboard

- **Decision:** no payment-method list in code. Enabled in the Dashboard: Cards, Apple Pay, Google Pay, Link, PayPal,
  Cash App Pay. All support subscriptions in Checkout for US customers.
- **Alternatives:** international with Adaptive Pricing and SEPA/Bacs (more to test); a hardcoded cards-and-wallets list (weaker fit).
- **Why:** consumer streaming is mobile- and wallet-heavy. A recurring card-on-file wallet or PayPal suits it. Turning a method on
  without a deploy is a demo talking point. Delayed-notification methods like ACH are left off: a streaming signup needs instant access.

## D-8 · 2026-12-06 · Accepted: Only one extra, the Customer Portal

- **Decision:** after subscribing, "Manage subscription" opens Stripe's Customer Portal (switch plan, update card, cancel).
- **Rejected for now:** free trial, webhook endpoint, "behind the scenes" demo panel, promotion codes. All go under "with more time".
- **Why:** the Portal shows the whole subscription lifecycle for about 20 minutes of work. Everything else adds surface without
  changing what the meeting would discuss.

## D-9 · 2026-12-06 · Accepted: Prices live in Stripe, addressed by lookup keys, created by a seed script

- **Decision:** 3 Products × 2 Prices (monthly, annual), with lookup keys such as `bulu_standard_annual`. Amounts shown in the
  UI come from Stripe (`GET /api/plans`), and marketing copy comes from `src/shared/plans.ts`. `npm run seed` creates them idempotently.
- **Alternatives:** hardcoded Price IDs in env (they break across accounts); hardcoded display amounts (can drift from what's charged).
- **Why:** one source of truth for money, and reviewers can reproduce the demo on their own test keys.

## D-10 · 2026-12-06 · Accepted: No webhooks in scope

- **Why:** the brief's flow doesn't need them. The success page retrieves the session server-side (`status === 'complete'`),
  as Stripe's embedded guide shows. With no database (D-5) there's nothing to provision. The note will say that production
  access provisioning belongs on `checkout.session.completed` / `customer.subscription.*`.

## D-11 · 2026-12-06 · Accepted: The Portal is reached through the Checkout Session id

- **Decision:** `POST /api/portal-sessions {sessionId}` retrieves the session server-side and opens the portal for its customer.
- **Trade-off:** whoever holds the `session_id` URL can open that customer's portal. This is acceptable for a test-mode demo
  with no auth (D-5). In production the customer would come from the authenticated user. Called out in the note.

## D-12 · 2026-12-06 · Accepted: Deploy a walking skeleton first

- **Why:** hosting surprises (build args, secrets, health checks) show up on hour one instead of the last hour, and every story
  after that is verified on the live URL the reviewers will use.

## D-13 · 2026-12-06 · Accepted: The publishable key is committed in `fly.toml [build.args]` (BULU-1)

- **Why:** Vite inlines `VITE_STRIPE_PUBLISHABLE_KEY` at build time, and fly build args reach only the build. Publishable keys
  are public by design, so committing it means a plain `fly deploy` always produces a working build. The secret key lives only
  in `fly secrets`.
- **Rejected:** a runtime `/api/config` endpoint (more code for little gain); `--build-arg` on every deploy (easy to forget,
  and checkout breaks silently).

## D-14 · 2026-12-06 · Accepted: One always-on Machine in `iad` (BULU-1)

- **Decision:** `fly launch --ha=false` and `min_machines_running = 1`.
- **Why:** reviewers never hit a cold start. US East matches US customers (D-7). A few dollars a month buys a better first
  impression. Scale down after the review. fly's default would be 2 machines, giving a demo redundancy it doesn't need.

## D-15 · 2026-12-06 · Accepted: Feature branches off `Develop` (BULU-1)

- **Decision:** `feature/BULU-n-*` is cut from `Develop` and merged back to `Develop`. `Develop` is merged to `main` for releases. This mirrors the S3ALE flow.

## D-16 · 2026-12-06 · Accepted: Plan copy lives in Stripe Products (BULU-2)

- **Decision:** the seed writes `name`, `description` and `marketing_features` onto each Product, and `/api/plans` reads them from
  Stripe. The shared module holds only plan ids, lookup keys, display order and the `recommended` flag. The seed's catalog
  definition (amounts and copy) is seed-only input and is never bundled into the client.
- **Why:** Stripe is the system of record (D-5), and "edit a plan in the Dashboard and the site updates with no deploy" is a demo
  point alongside D-7.
- **Rejected:** copy in `src/shared/plans.ts`, which would let the Dashboard and the site disagree.

## D-17 · 2026-12-06 · Accepted: The seed reconciles price changes by replace-and-archive (BULU-2)

- **Decision:** when an amount changes, create a new Price with `transfer_lookup_key: true` and archive the old one.
- **Why:** Price amounts are immutable, and this is Stripe's documented approach (docs.stripe.com/products-prices/manage-prices).
  Existing subscriptions keep their price. **Rejected:** failing on drift.

## D-18 · 2026-12-06 · Accepted: API errors are a JSON `{error:{code,message}}` shape (BULU-2)

- **Decision:** `/api/plans` returns 503 when the catalog is incomplete or Stripe fails, and serves a stale cache instead when one
  exists. Unknown `/api/*` routes return a JSON 404.
- **Why:** never render a plan without a real price. Errors stay machine-readable for the client.
- **Amended (code review):** the Stripe client uses a 10s timeout with 1 retry, instead of the SDK's default 80s. Concurrent
  `/api/plans` requests share one fetch, and a failed refresh serves the stale catalog for 30s before Stripe is asked again.
  So an outage gives a fast stale or 503 response, not a hang per visitor.

## D-19 · 2026-12-06 · Accepted: A plan's Prices must belong to its own Product (BULU-2, code review)

- **Decision:** `/api/plans` accepts a lookup key's Price only if its Product is `bulu_<plan>`. Otherwise the key counts as missing,
  so the response is a 503, or the stale catalog when one is cached.
- **Why:** lookup keys can be moved in the Dashboard. Without the check, one plan's copy could sit next to another plan's price, and
  Checkout (BULU-4) would bill for something other than what the page showed.
- **Rejected:** trusting the lookup key alone.

## D-20 · 2026-12-06 · Accepted: Bulu's identity is "night + coral" (BULU-3)

- **Palette:**
  - background `#0E0B1F`, card surface `#1A1533`;
  - text `#F4F1FF`, muted text `#A9A3C7`;
  - coral accent `#FF6B5A` for actions and the recommended plan;
  - amber focus ring `#FFD166`.
- **Tokens:** all colors, spacing, radii and type sizes are CSS variables in one tokens file.
- **Font:** one open-license variable font, self-hosted as woff2. No CDN and no new npm dependency.
- BULU-4 sets the Stripe Dashboard Branding to the same colors.
- **Why:** the dark theme reads as "streaming" at a glance, and coral is clearly not Hulu's green. A self-hosted font gives the same look on
  every device without a third-party request.
- **Rejected:** a light theme with violet; the system font stack, which renders differently per OS; a UI kit, which looks generic.

## D-21 · 2026-12-06 · Accepted: Prices lead with what is charged, and savings are never overstated (BULU-3)

- **Decision:**
  - The main price for an interval is the amount that interval bills ("$89.99/year").
  - Annual also shows the monthly equivalent and the dollar saving against 12 monthly payments, computed from the live amounts.
  - The percentage is rounded **down**: 16.6% shows as "Save 16%".
  - The client holds no amounts.
- **Why:** an honest checkout is a Stripe value and a trust signal. The roadmap's "~17%" would round 16.6% up.

## D-22 · 2026-12-06 · Accepted: BULU-3 owns routing and the `/checkout` order summary (BULU-3)

- **Decision:**
  - `react-router` handles `/`, `/checkout` and a not-found view.
  - The interval lives in the URL (`/?interval=annual`), so links, Back and "Change plan" keep it.
  - `/checkout` checks `plan` and `interval` against `/api/plans` for **display only**. BULU-4 validates them again server-side before
    creating a Checkout Session.
- **Why:** the live site never has a dead end between stories, and BULU-4 only adds the payment form.

## D-23 · 2026-12-06 · Accepted: A custom picker, not Stripe's Pricing Table (BULU-3)

- **Why:**
  - The Pricing Table sends customers to Stripe-hosted Checkout and documents no embedded mode (docs.stripe.com/payments/checkout/pricing-table,
    read 2026-12-06), which conflicts with D-6.
  - It creates the Checkout Sessions itself, so the demo wouldn't show our own Checkout Sessions API integration.
  - Its layout can't be controlled.
- **Noted for the demo:** it's the right no-code choice for a business without engineers.

## D-24 · 2026-12-07 · Accepted: Checkout is branded in code through `branding_settings` (BULU-4)

- **Decision:** every Checkout Session sets:
  - `background_color` `#0E0B1F`, `button_color` `#FF6B5A`;
  - `border_style` `pill`, `font_family` `inter` (Checkout has no Manrope; Inter is the closest).
- **Fallback:** if the dark form fails contrast, drop `background_color`.
- **Why:** CSS can't cross Stripe's iframe. Branding in code is versioned, works on a reviewer's own keys with no Dashboard step, and keeps
  D-20 in one place.
- **Rejected:** Dashboard Branding (manual, per account); a light form (less seamless).
- **Amends:** the roadmap's "set Branding colors and logo" manual step for BULU-4.

## D-25 · 2026-12-07 · Accepted: The server alone decides what is charged (BULU-4)

- **Request:** `POST /api/checkout-sessions` reads only `planId` and `interval` and checks them with `isPlanId`/`isInterval`. It takes the
  Price id from the server's validated catalog (lookup key, active, USD, the plan's own Product: D-9, D-19). It never uses a Price id or
  amount from the client.
- **Session:**
  - `mode: 'subscription'` and `ui_mode: 'embedded_page'`;
  - one line item at quantity 1;
  - `return_url` from `APP_ORIGIN` in production (set in `fly.toml`), else the request origin in dev (`/return?session_id={CHECKOUT_SESSION_ID}`). Amended 2026-12-07 after code review: the `Host` header is client-controlled;
  - `adaptive_pricing: { enabled: false }` (D-7);
  - no pre-created Customer (Checkout creates it).
- **Errors:** invalid input → 400 `invalid_plan`; malformed JSON → 400 `invalid_json`; catalog or Stripe failure → 503 `checkout_unavailable`.
- **Response:** only `clientSecret`.
- **Why:** the trust boundary is one route with one rule, and the catalog cache already proves the Price is the one the page showed.

## D-26 · 2026-12-07 · Accepted: Payment methods as the test account offers them (amends D-7) (BULU-4)

- **Decision:** the methods offered are Cards (plus Apple Pay and Google Pay on supporting devices), Link, Cash App Pay, Klarna and Amazon Pay.
- **PayPal is left out:** it wasn't available to this account.
- **Klarna and Amazon Pay are kept:** they were already on in the Dashboard, and the user chose to keep them.
- **Link's "Bank" (Instant Bank Payments) is kept:** Stripe's Link panel says it gives "instant confirmation", so it fits D-7's instant-access rule. ACH Direct Debit stays off.
- **Seen on a live session (2026-12-07):** `payment_method_types` = `card, klarna, link, cashapp, amazon_pay`.
- **Why:** D-7 still holds (the Dashboard decides, there's no list in code). This records what the account actually offers.

## D-27 · 2026-12-07 · Accepted: Success means Stripe says `complete` and paid (BULU-5)

- **State mapping:** `GET /api/checkout-sessions/:id` maps the session to one `state`:
  - `complete` when `status === 'complete'` and `payment_status` is `paid` or `no_payment_required`;
  - `processing` when it's complete but unpaid;
  - `open`;
  - `expired`.
- Only `complete` carries receipt and renewal details.
- **Amended 2026-12-07 (code review):** success depends on `status` and `payment_status` alone. Plan name, plan id and interval
  are best-effort (`null` if unreadable), and never turn a paid session into an error. The plan comes from the lookup key, else from
  the Product id (`bulu_<plan>`, D-19) and the Price's recurring interval, because re-seeding moves lookup keys to new Prices.
- The renewal date is the subscription item's `current_period_end` (the pinned API keeps it there). The receipt is the first invoice's `hosted_invoice_url`.
- **Why:** the brief asks for a page "showing the payment went through", and CLAUDE.md requires real session state. A redirect alone proves nothing.

## D-28 · 2026-12-07 · Accepted: The session lookup is narrow and uncached (BULU-5)

- The id must match `^cs_(test|live)_[A-Za-z0-9]+$` before Stripe is called.
- **Errors:** 400 `invalid_session`, 404 `session_not_found`, 503 `confirmation_unavailable`.
- **Response:** the fixed summary only, with `Cache-Control: no-store`.
- Whoever holds the `session_id` URL can see the plan and email. This is accepted with D-11 for a test-mode demo; in production it sits behind sign-in.
- **Why:** the smallest surface that serves the page; a malformed id costs no Stripe call.

## D-29 · 2026-12-07 · Accepted: The seed configures the Customer Portal

- **Decision:** `npm run seed` creates or updates one billing-portal configuration, tagged with metadata `app: bulu`. It allows:
  - switching between the six Bulu prices;
  - updating the card and viewing invoice history;
  - cancelling at period end, with a reason prompt.
- **How:** the server finds that configuration by its metadata (cached) and passes its id to every portal session.
- **Why:** it's versioned and reproducible on a reviewer's own keys, like D-24.
- **Rejected:** configuring the portal only in the Dashboard (manual, per account).
- **Manual step:** the portal's colors and logo come from Dashboard → Branding. Stripe offers no API for them.

## D-30 · 2026-12-07 · Accepted: Upgrades are charged now, downgrades wait for period end

- **Decision:** the portal configuration uses `proration_behavior: 'always_invoice'`, and `schedule_at_period_end` on `decreasing_item_amount`
  and `shortening_interval`.
- **Why:** a switch produces a visible, correct invoice immediately (a demo point), and nobody is refunded mid-term.

## D-31 · 2026-12-07 · Accepted: The success page shows the subscription as it is now

- **Decision:** `/return` keeps checkout's answer for *whether* the payment went through (D-27). For a complete session:
  - Plan, Billing and Next payment come from the live subscription's current price and period;
  - Billing shows the recurring price, not `amount_total`;
  - "Cancels on <date>" replaces Next payment when `cancel_at_period_end` is set;
  - an ended subscription says so.
- **The portal returns there.**
- **Why:** after a change in the portal, a page showing the checkout-time plan would be wrong. This also resolves BULU-5 review note 5
  (Billing showed the first payment rather than the recurring price).
- **Amended 2026-12-08 (BULU-6 story-check and code review):**
  - Billing dates are shown in the **Stripe account's time zone**, as Stripe's portal, Dashboard and receipts show them. This replaces the visitor's time zone, which BULU-5 had accepted.
  - Bulu's account is set to `Etc/UTC` (read from the API), so the client formats dates in UTC. Supporting an account set to another zone is "with more time".
  - The check: with the browser in America/Chicago, a period ending at 02:50 UTC on Dec 8 showed Dec 7 on our page but Dec 8 in the portal.
  - While a cancellation is pending, the lead line says "Your <plan> plan won't renew.", and the "Cancels on <date>" row carries the date.

## D-32 · 2026-12-08 · Accepted: The submission note and the demo script are private working files (BULU-7)

- **Decision:** both live in a gitignored `submission/` folder at the repo root.
  - The repo stays code plus the decision trail (D-3).
  - The note is submitted separately; the script is meeting prep.
- **Why:** the user's choice. The note restates the decision log, and a reviewer reads the note anyway.

## D-33 · 2026-12-08 · Accepted: The Stripe test data is kept as demo material (BULU-7)

- **Decision:** the test account keeps the verification history (a proration invoice, a scheduled downgrade, a pending cancel), and the demo script points at it.
- **Rejected:** deleting the test data for a clean slate before the meeting.
