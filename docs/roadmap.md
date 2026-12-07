# Roadmap

Status: **Approved** (2026-12-06). Architecture in `docs/architecture.md`. Each story below is the input
to `/story-start` (paste the block). Estimates are **your** time (review, Dashboard setup and verification included),
not agent time.

**Budget: ~4h15m** against the brief's 3–5h. The brief's "done" line is reached at the end of **M2**.

| Milestone | Stories | Outcome | Est. |
|---|---|---|---|
| M1 · Walking skeleton | BULU-1, BULU-2 | Live fly.io URL; Stripe catalog exists and is served by `/api/plans` | 1h |
| M2 · Brief complete | BULU-3, BULU-4, BULU-5 | Pick plan → pay (Embedded Checkout) → verified success page, live | 2h10m |
| M3 · Lifecycle + submit | BULU-6, BULU-7 | Manage subscription via the Portal; polish, README and note | 1h05m |

Order rationale: deploy first (BULU-1) so hosting surprises show up on hour one, not hour four. Each story after
that ships to the live URL. Picker before checkout so the UI shape drives the API, not the reverse.

---

## Before BULU-1: your setup (~15m, not agent work)

- [ ] Stripe account in **test mode**: copy `sk_test_` / `pk_test_` into `.env`.
- [ ] Install flyctl (`pwsh -c "iwr https://fly.io/install.ps1 -useb | iex"`), then `fly auth login`.
- [ ] Create the GitHub repo (empty, no README) when you're ready to push.

---

## BULU-1 · Deploy the walking skeleton to fly.io · 30m

As the demo presenter, I want the app live on a public URL from day one, so that every later story is verified where
reviewers will see it.

- Multi-stage Dockerfile; `fly.toml` with `/api/health` check and auto stop/start; `.dockerignore`.
- `VITE_STRIPE_PUBLISHABLE_KEY` as a build arg; `STRIPE_SECRET_KEY` via `fly secrets`.
- Done when: the placeholder page shows "API: ok" at `https://<app>.fly.dev`.
- Manual: `fly launch --no-deploy`, `fly secrets set`, `fly deploy`.

## BULU-2 · Stripe catalog + plans API · 30m

As Bulu, I want my 3 plans × monthly/annual defined in Stripe and served by my API, so that prices have one source of
truth and anyone can recreate the catalog in their own test account.

- `src/shared/plans.ts`: plan ids, names, features, lookup keys, display order.
- `npm run seed`: idempotent create/update of 3 Products and 6 Prices keyed by lookup key.
- Stripe client module (API version pinned). `GET /api/plans` returns copy plus live amounts. A short in-memory cache.
- Done when: seeding twice changes nothing; `/api/plans` returns 6 correct prices locally and live.

## BULU-3 · Plan picker · 60m (the craft-heavy one)

As a prospective subscriber, I want to compare three plans and switch between monthly and annual billing, so that I can
see what I get and what I save before I pay.

- Landing hero plus 3 plan cards; monthly/annual toggle with "save ~17%" made concrete in dollars; a recommended plan highlighted.
- Selecting a plan goes to `/checkout?plan=…&interval=…`. Loading and API-error states. Responsive and keyboard-accessible.
- Original Bulu visual identity (not Hulu's). Design tokens in CSS variables.
- Done when: it looks demo-ready at desktop and mobile widths; amounts match Stripe exactly.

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

## BULU-5 · Verified success page · 30m

As a new subscriber, I want clear confirmation of what I subscribed to and when I'll next be charged, so that I trust
the payment went through.

- `GET /api/checkout-sessions/:id` → `{status, plan, interval, amount, email, nextBillingDate}` from Stripe.
- `/return`: `complete` → success; `open` → back to checkout with a message; missing or invalid id → friendly error.
- Done when: the success page reflects real Stripe data live; a refresh is stable; a declined card (`4000 0000 0000 0002`)
  never shows success. **The brief's requirements are met here (M2).**

## BULU-6 · Manage subscription (Customer Portal) · 20m

As a subscriber, I want to switch plans, update my card or cancel, so that I stay in control without contacting support.

- `POST /api/portal-sessions {sessionId}` → portal URL; "Manage subscription" on the success page.
- Dashboard (manual): Portal config in test mode — update payment method, cancel, switch between the 6 prices; return URL.
- Done when: from the success page you can switch Standard monthly → Premium annual, and see it in the Dashboard.

## BULU-7 · Polish pass + submission · 45m

As the candidate, I want the live demo, README and note to tell one coherent story, so that reviewers see the decisions,
not just the code.

- `/story-check` across the whole flow on the live URL (desktop and mobile), `/code-review`, fixes.
- README: live URL, test cards, how to run with your own keys (`npm run seed`), architecture link.
- Draft the 1–2 page note from `docs/decisions.md` and the story progress logs (you edit the final voice).
- Demo script for the meeting: the flow, then the Dashboard (customers, subscriptions, invoices), then toggling a payment method.

---

## Parked: "with more time" (don't build; these go in the note)

Accounts + DB synced by webhooks · webhook-driven provisioning · free trial · promotion codes · Stripe Tax ·
Adaptive Pricing + SEPA/Bacs for international · "behind the scenes" demo panel · e2e tests (Playwright) in CI.
