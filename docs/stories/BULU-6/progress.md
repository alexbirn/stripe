# BULU-6: Manage subscription (Customer Portal) — progress

- **Key:** BULU-6 · **Title:** Manage subscription (Customer Portal) · **Roadmap:** M3
- **Started:** 2026-12-07 · **Branch:** `feature/BULU-6-customer-portal`, cut from `Develop` after fast-forwarding it to `main` (5c1b3fa)
- **Spec:** `spec.md`, Approved 2026-12-07 · **New decisions:** D-29, D-30, D-31 (appended to `docs/decisions.md`)

## Decisions made in /story-start (question → answer)

1. Where do the portal's rules live? → **In code, via the seed** (D-29).
2. When is an upgrade charged? → **Charge the difference now** (`always_invoice`); downgrades are scheduled at period end (D-30).
3. Set the portal's look in Dashboard → Branding? → **Yes**. This is a manual step for the user, written out in the plan.
4. Where does the portal return to? → **The success page, showing the subscription as it is now** (D-31). This also resolves BULU-5 review note 5.
5. Branch base? → **Option A:** fast-forward `Develop` to `main` (no commit), then branch from `Develop`.

## Stripe facts checked (2026-12-07)

- Sources: docs.stripe.com `customer-management/integrate-customer-portal`, `customer-management/configure-portal`,
  `api/customer_portal/configurations/create`, `billing/subscriptions/prorations`, and the `stripe@23.2.0` SDK types.
- A configuration takes up to 10 products, each with a list of price ids, plus `metadata` and `name`.
- `schedule_at_period_end` conditions: `decreasing_item_amount`, `shortening_interval`.
- Cancellation: `mode: at_period_end`, with `cancellation_reason` options.
- Proration: the portal's default `proration_behavior` is `none`; `always_invoice` bills the difference immediately.
- Branding: Dashboard only.

## Open questions

- **A1:** does a portal configuration created in code avoid needing a default saved in the Dashboard? **Fallback:** save the default once in the Dashboard.
- **A2:** can one product's monthly and annual prices both appear in one configuration?
- Both are proven live in the plan's verification group.

## /story-plan (2026-12-07)

- `BULU-6.plan.md` was **approved by the user on 2026-12-07**.
- No `design.md`: the choices are already recorded as D-29 to D-31.
- **Groups:**
  - **G1, code (T1–T8, plinth-no-java):**
    - shared types;
    - seed portal configuration;
    - `POST /api/portal-sessions`;
    - live subscription on the success page;
    - client button and states;
    - architecture docs.
  - **G2, user (manual):** `npm run seed` twice, Dashboard Branding, `fly deploy`.
  - **G3:** live verification in Claude in Chrome.

## G1: implemented (2026-12-07)

- Implemented via plinth-tech-lead → plinth-no-java, T1–T8, tests first for T2, T4 and T6.
- **Checks re-run by the main session:** typecheck ✔, 196/196 tests ✔ (154 before, 42 new), build ✔. The files match the plan's checklist. No commit was made and no Stripe calls.
- **curl** on the built server with no key: `{}` → 400 `invalid_session` with `no-store`; malformed JSON → 400; `cs_test_x` → 503. The 404 and 409 cases are checked live in G3.
- **Minor deviations, accepted:**
  - a `.button:disabled` style for the busy state;
  - the inline error is amber (`--color-focus`), pending a visual check in G3;
  - the configuration lookup is a testable factory (`createPortalConfigurationFinder`);
  - the README notes that the portal's colors come from Dashboard Branding.
- **Risk noted:** the portal configuration id is cached for the life of the process. If the configuration is deactivated by hand, the route answers 503 until a restart. The seed keeps the oldest configuration, so the id is stable.

## G2 (user) and G3 live verification (2026-12-07)

- **Approach:**
  - **G2 (user):** seed run (portal configuration created, then unchanged), Branding set, `fly deploy`.
  - **Where the checks ran:** the test payment and the portal changes ran from a **local production build** (`localhost:4455`), because my rules allow test-card entry only on a local host. The same Stripe test account and the same portal configuration were used.
  - **On the live site:** the API checks, and opening the portal and returning.

| AC | Evidence |
|---|---|
| AC-1 | Probe: exactly 1 active configuration with `app: bulu`, which is also the account default; the user's re-run reported unchanged |
| AC-2 | Live `/return` (the Basic session) → Manage subscription → billing.stripe.com portal listing Bulu Basic → "Return to …" → `bulu-demo.fly.dev/return` for the same session. Locally, same with Standard. **A1 confirmed:** the API-created configuration works without a Dashboard step |
| AC-3 | Standard monthly → Premium annual: "Amount due today $185.00" → Confirm and pay. Probe: `bulu_premium_annual`, invoice `subscription_update` **paid $185.00**. **A2 confirmed:** the portal shows a Monthly/Annual toggle on each plan, offering all six prices |
| AC-4 | Premium annual → Basic monthly: "Updates on Dec 8, 2027", nothing due; the portal shows "Updates to Bulu Basic on Dec 8, 2027" |
| AC-5 | Cancel plan → reason chips (chose "I no longer need it") → "Access ends on December 8, 2027". Probe: `status active`, **`cancel_at` set, `cancel_at_period_end: false`** (A8: the newer API uses `cancel_at`, which the code reads), feedback `unused`. Cancelling released the scheduled downgrade |
| AC-6 | Return after the switch → "Bulu Premium · $199.99 billed yearly · Next payment December 7, 2027" (`switched.jpg`). After the cancel → "Cancels on December 7, 2027" replaces Next payment (`cancels.jpg`). The receipt link is unchanged. The ended state is covered by unit tests only (it can't be produced on demand) |
| AC-7 | Live curl: `{}` → 400 `invalid_session`; unknown id → 404 `session_not_found`; the open (declined) session → 409 `not_subscribed`; all with `no-store`. A valid session → `{url}` only, host billing.stripe.com |
| AC-8 | Simulated 503: the button shows "Opening…" (disabled, `aria-busy`), then the amber alert "We couldn't open subscription management. Try again.", and the button works again (`portal-error.jpg`) |
| AC-9 | The portal sidebar is the Bulu dark navy and the buttons are coral (`portal.jpg`) |
| AC-10 | The live deploy serves the button, the portal session and the return (`success-live.jpg`). 375 px: the button wraps above the two links, with no overflow (`cancels-375.png`) |

**Issues found for /story-check:**
1. Our page says **December 7, 2027** where the portal and the Dashboard say **Dec 8**.
   - The period ends 02:50 UTC, and we format in the browser's time zone.
   - This was accepted in BULU-5, but it's now visible side by side with the portal.
   - Proposed fix: format billing dates in UTC.
2. The portal says **"Bulu sandbox"** (the account's public business name). Optional: set the Public business name to "Bulu" in the Dashboard.
3. While canceling, the card still says "You're subscribed / Welcome to Bulu Premium." It's accurate, but it could read "Your subscription is set to end" (optional copy polish).

## /story-check (2026-12-07)

- **Passed:** typecheck, 196/196 tests, build.
- **Secrets scan:** clean. `STRIPE_SECRET_KEY` is read only in the server and scripts.
- **Trust boundary:** the portal POST sends only `sessionId`; the customer, configuration and return URL are the server's.
- **No leftovers:** no debug output or TODOs.
- **Scope:** the diff against 5c1b3fa matches the plan's file checklist plus the story docs. There are no accidental files.
- **Branch note:** G1 is committed (6ba2323), and `Develop` points at the same commit.
- **AC evidence:** see the G3 table. Every AC is covered; for AC-6, the ended state is covered by unit tests only.
- **Issues raised:**
  1. Billing dates should be formatted in UTC, to match the portal and Stripe.
  2. Public business name "Bulu sandbox" (Dashboard, optional).
  3. Lead copy while canceling (optional).

## Story-check fixes (2026-12-08)

- **User's answers:** 1) yes, 2) done by the user (Public business name is now "Bulu"), 3) yes. Fixes made by plinth-no-java:
  - `formatDate` now formats in UTC, with a test for 02:50 UTC on Dec 8 giving "December 8, 2027". The tests also pass with `TZ=America/New_York`.
  - While a cancellation is pending, the lead line reads "Your <plan> plan stays active until <date>."
- **D-31 amended.**
- **Checks re-run:** typecheck ✔, 197/197 tests ✔, build ✔.
- **Local check:** the local API returns `canceling` for the cancelled test subscription, with `cancelDate` 2027-12-08T02:50Z, and the lead renders "Your Bulu Premium plan stays active until December 8, 2027." This matches the portal.
- **Not checked visually:** the browser extension was disconnected, so the updated card is checked on the live site after the deploy.

## Next

1. Commit, then `fly deploy`.
2. `/code-review`.
3. `/story-pr BULU-6`.
