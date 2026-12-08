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

## /code-review (2026-12-08, on 77fd7e6)

| # | Finding | Decision |
|---|---|---|
| 1 | UTC may not be what Stripe shows; the account's time zone might be | Read-only probe: the account time zone is `Etc/UTC`, and the portal showed Dec 8 with the browser in Chicago. **No code change.** D-31 and the `formatDate` comment now say "the account's time zone, UTC on this account" |
| 2 | "You're subscribed" while canceling | **No change.** It's true until the period ends, and the portal also calls the plan active |
| 3 | The cancel date shown twice (lead and row) | **Fixed:** the lead now says "Your <plan> plan won't renew."; the row keeps the date |
| 4 | Canceling with no date looked active | **Fixed with 3:** the lead depends on `canceling` alone |
| 5 | The UTC test only catches a regression west of UTC | **Fixed:** added a 23:30Z case |
| 6 | Commits went to `main` with `fix(Bulu): …` messages | User: will use `BULU-<n>: …` on the feature branch from BULU-7 on |

- **Review fixes made** (plinth-no-java). The main session re-ran typecheck ✔, 197/197 tests ✔ and build ✔. The pricing tests also pass with `TZ=Asia/Tokyo` and `TZ=America/Chicago`.

## Live check after the review-fix deploy (2026-12-08)

- **Cancelled subscription:** "You're subscribed", "Your Bulu Premium plan won't renew.", "Cancels on December 8, 2027". The date now matches the portal; `cancels.jpg` was replaced with this view.
- **Active Basic subscription:** "Welcome to Bulu Basic.", "Next payment January 8, 2027", matching the portal's "due Jan 8, 2027".
- **Round trip:** the live portal round trip still works.
- **Open item:** the portal still says **"Bulu sandbox"**. That name comes from the sandbox itself, not the Public business name. The user can rename the sandbox (Dashboard → account/sandbox switcher → Manage sandboxes → rename), or leave it.

## 2026-12-08: PR text

- **Story check:** no open issues. 1) and 3) are fixed, 2) is done by the user; the code review is resolved (fixes 3–5, notes for 1 and 6).
- **Git state:** the code is on `main` up to f286691. The code-review round was restored from `stash@{0}` (it had been stashed during a rebase), so the working tree matches what's deployed.

### Commit message (the restored review round plus the docs)

```text
BULU-6: Address code review and record the live check

- The lead line while canceling says the plan won't renew; the "Cancels on" row alone carries the date.
- A 23:30 UTC date test catches a time-zone regression east of UTC too.
- D-31 and the formatDate comment say dates follow the Stripe account's time zone (UTC on Bulu's account).
- Progress: code-review decisions and the live check after the deploy. The cancels screenshot is refreshed.
```

### PR title

`BULU-6: Manage subscription with the Stripe Customer Portal`

### PR description

```markdown
## Summary
A subscriber can now click **Manage subscription** on the success page to open Stripe's Customer Portal. There they can switch
between the six Bulu plans, update their card, see invoices or cancel. When they come back, the page shows the subscription as it
is now. Upgrades are charged the prorated difference straight away; downgrades and cancellations take effect at the end of the period.

## Changes
- **Seed:**
  - `npm run seed` also creates or updates one Customer Portal configuration (`metadata.app = bulu`). It allows price switching among
    the six Bulu prices, card updates, invoice history, and cancel at period end with a reason.
  - It compares only the fields it owns, ignoring order, and deactivates any duplicates. Re-runs report `unchanged`.
- **Server:**
  - `POST /api/portal-sessions {sessionId}`: checks the id, retrieves the Checkout Session, and requires it to be complete and paid with a customer.
    - It opens the portal with the Bulu configuration (looked up once, then cached) and returns to `<APP_ORIGIN>/return?session_id=…`.
    - Errors: 400 `invalid_session`, 404 `session_not_found`, 409 `not_subscribed`, 503 `portal_unavailable` (with a seed hint in the log).
      Every response is `no-store`.
    - The client sends only the session id. The server decides the customer, configuration and return URL, and the portal URL is never logged.
  - `/api/checkout-sessions/:id` now shows the **live subscription**: its current price, plan and amount (the recurring price), plus
    `subscription: active | canceling | ended` and `cancelDate`. Plan names come from the catalog. Success is still decided by the checkout alone (D-27).
- **Client:**
  - Manage subscription is the primary action. While it works it shows "Opening…" and is disabled; on failure an inline alert offers a retry;
    a `pageshow` reset stops it sticking after the browser's back button.
  - When a cancellation is pending, "Cancels on" replaces Next payment and the lead says the plan won't renew. An ended subscription gets its own card with See plans.
  - Billing dates are shown in the account's time zone (UTC), matching the portal and receipts.
- **Shared:** `SessionSummary` gains `subscription` and `cancelDate`; new `PortalSessionResponse`.
- **Docs:**
  - D-29, D-30 and D-31 (with an amendment).
  - README: the seed now configures the portal, and an `rk_test_` key needs Customer portal write.
  - `architecture.md`.
  - BULU-6 spec, plan, progress and screenshots.

## Decisions
- **D-29:** the seed configures the Customer Portal in code. Its look is the one manual step (Dashboard → Branding).
- **D-30:** upgrades are charged now (`always_invoice`); downgrades wait for period end (`decreasing_item_amount`, `shortening_interval`).
- **D-31:** the success page shows the subscription as it is now, and the portal returns there.
  - Amended: dates follow the Stripe account's time zone (UTC).
  - Amended: while canceling, the lead says the plan won't renew.

## How to test
- `npm install && npm run seed && npm run dev` → http://localhost:5173. The seed's last row should read `portal configuration created`; run it
  again and it should read `unchanged`.
- Subscribe to Standard monthly with `4242 4242 4242 4242` → success → **Manage subscription** opens the portal.
- Update plan → Premium, Annual → "Amount due today" (prorated) → Confirm and pay → Return to Bulu.
  The page shows "Bulu Premium · $199.99 billed yearly", and the Dashboard shows a paid `subscription_update` invoice.
- Update plan → Basic monthly → "Updates on <period end>", nothing due.
- Cancel plan → pick a reason → Return. The page shows "Your Bulu Premium plan won't renew." and "Cancels on <date>", the same date as the portal.
- `curl -X POST localhost:4242/api/portal-sessions -H 'Content-Type: application/json' -d '{}'` → 400. An unknown `cs_test_…` id → 404.
  A declined, open session → 409.
- Run `npm test`: 197 tests.

## Acceptance criteria
- [x] AC-1 The seed sets up exactly one portal configuration. Verified by 11 unit tests, the seed output (created, then unchanged) and a read-only API check.
- [x] AC-2 Manage subscription opens the portal and returns to the same `/return`. Verified live on bulu-demo.fly.dev.
- [x] AC-3 Standard monthly → Premium annual is charged now. Verified: a $185.00 `subscription_update` invoice, paid.
- [x] AC-4 A downgrade waits for period end. Verified in the portal: "Updates on Dec 8, 2027", nothing due.
- [x] AC-5 Cancel at period end with a reason. Verified: reason prompt shown; `cancel_at` set, the subscription still active, feedback `unused`.
- [x] AC-6 The page shows the subscription as it is now. Verified live after a switch and after a cancel. The ended state is covered by unit tests.
- [x] AC-7 The API refuses bad requests. Verified by live curl (400, 404, 409, `no-store`, `{url}` only) and 21 unit tests.
- [x] AC-8 Inline error and retry. Verified with a simulated 503 in the browser.
- [x] AC-9 Branded portal. Verified: Bulu navy and coral after the Dashboard Branding step.
- [x] AC-10 Live. Verified on https://bulu-demo.fly.dev; 375 px has no overflow.

## Screenshots
- `docs/stories/BULU-6/screenshots/portal.jpg`: the branded portal
- `docs/stories/BULU-6/screenshots/switched.jpg`: back on Bulu after upgrading to Premium annual
- `docs/stories/BULU-6/screenshots/cancels.jpg`: pending cancellation
- `docs/stories/BULU-6/screenshots/portal-error.jpg`: inline error
- `docs/stories/BULU-6/screenshots/cancels-375.png`: 375 px
- `docs/stories/BULU-6/screenshots/success-live.jpg`: live success card with Manage subscription

🤖 Generated with [Claude Code](https://claude.com/claude-code)
```

### Note material
- **Built:** subscription management through Stripe's Customer Portal, configured in code by the seed rather than clicked together in the Dashboard. A reviewer's own test keys reproduce it, and every rule is versioned. The success page reads the live subscription, so a plan switch or cancellation shows up as soon as the customer returns.
- **Judgment calls:**
  - Upgrades are invoiced immediately, so the demo shows real money moving in the Dashboard. Downgrades and cancellations wait for period end, so nobody is refunded mid-term.
  - Billing dates follow the Stripe account's time zone, so Bulu's page, the portal and the receipts agree. This came out of comparing them side by side, where our date was a day off.
  - Portal access through the session-id link (D-11) is an accepted demo trade-off; in production it would sit behind sign-in.
- **AI use:**
  - The spec questions were grounded in docs.stripe.com and the SDK types. plinth-tech-lead → plinth-no-java built it, tests first (42 new tests).
  - Live verification in Claude in Chrome proved the open assumptions: an API-created configuration needs no Dashboard default, and the portal's monthly/annual toggle works. It also found that the portal sets `cancel_at`, not `cancel_at_period_end`; the code read both.
  - /code-review flagged the UTC choice. A read-only API check showed the account's time zone is UTC, so the code stayed and the decision text was corrected.

## Next

1. Commit (`BULU-6: …`).
2. `git stash drop` (stash@{0} is now redundant).
3. BULU-7 (polish and submission).
