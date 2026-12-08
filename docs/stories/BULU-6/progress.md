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

## Next

1. Commit G1.
2. G2 (user): `npm run seed` twice (expect `created`, then `unchanged`), Dashboard Branding (U2), `fly deploy`.
3. G3: live check.
