# BULU-3: Plan picker — Functional Specification

Status: Approved (2026-12-06)
Date: 2026-12-06 · Estimate: 60m · Roadmap: M2 · Decisions: D-6, D-9, D-16, D-18 (+ new D-20–D-23 below)

## Summary

Replace the placeholder page with Bulu's landing page and plan picker:
- a short hero;
- three plan cards built from `GET /api/plans`;
- a Monthly/Annual switch that turns "save ~17%" into real dollars;
- a highlighted recommended plan.

Choosing a plan opens `/checkout?plan=…&interval=…`. There, BULU-3 shows a validated order summary, and BULU-4 adds Embedded
Checkout beside it. This is the first screen reviewers see, so craft is the point: an original Bulu identity, honest prices,
and loading, error, keyboard and mobile states that all hold up.

## User story

As a **prospective subscriber**, I want to compare Bulu's three plans and switch between monthly and annual billing, so that
I can see what I get and what I save before I pay.

## Framing (021)

- **Problem:** the brief's flow begins with "a customer can pick a plan" with monthly and annual options. There's nothing to
  pick from yet.
- **Current state:**
  - `src/client/App.tsx` is a placeholder that shows "API: ok".
  - There is no routing, styling or design tokens. No client dependencies beyond React.
  - `/api/plans` (BULU-2) returns 3 plans with copy, a `recommended` flag and amounts in cents. It returns 503 JSON on failure.
- **Desired state:** a visitor understands the three plans in seconds and sees the exact amount they'll be charged for either
  interval and the real annual saving. They pick one with mouse, touch or keyboard and land on a summary of that choice. The
  page looks like a real streaming brand on desktop and mobile.
- **Stakeholders:**
  - prospective subscribers;
  - the reviewers, whose bar is high because AI is expected;
  - the business in the demo meeting (Bulu's marketing);
  - BULU-4, which builds on `/checkout`, and BULU-5/6, which reuse the visual system.
- **Success:** the ACs below pass locally and on https://bulu-demo.fly.dev. Every amount on screen equals Stripe's.

## Assumptions & unknowns (023)

| # | Item | Type | Impact if wrong | Confidence | Validation |
|---|---|---|---|---|---|
| A1 | `/api/plans` is the only data source the picker needs. Its shape is stable (BULU-2, `PlansResponse`) | Assumption | Medium | High (shipped, verified live) | Typecheck against `src/shared/plans.ts` |
| A2 | All 3 annual prices are about 16.6% below 12 × monthly: Basic saves $17.89, Standard $29.89, Premium $39.89 | Assumption | Low | High (seeded amounts) | AC-2 against live `/api/plans` |
| A3 | `react-router` (already named in `docs/architecture.md`) is the only new runtime dependency. One self-hosted woff2 font file is the only new asset | Assumption | Low | High | Plan lists it with a one-line reason |
| A4 | Express's SPA fallback already serves `index.html` for `/checkout` and unknown client paths in production | Assumption | Medium | High (`src/server/index.ts` regex fallback) | AC-10 on the live URL |
| A5 | Stripe's no-code Pricing Table isn't a fit (see D-23) | Assumption | Low | **Verified** 2026-12-06 (docs, below) | done |
| U1 | Hero headline and supporting copy | Unknown | Low | — | Proposed in the plan. The user edits it |
| U2 | Which open-license variable font (e.g. Inter or Manrope) | Unknown | Low | — | Proposed in the plan, with its license file committed |

Sources: docs.stripe.com/payments/checkout/pricing-table (read 2026-12-06). It renders "a prebuilt, hosted payment page" and
"take[s] customers directly to Stripe Checkout", and documents no embedded mode. It allows at most 4 products. Styling is limited to
colors, font, language and button design in the Dashboard.

## Context (024)

- **Systems:** the React client (changes), the Express server (unchanged; serves `/api/plans` and the SPA fallback), Stripe
  (the source of amounts and copy behind `/api/plans`), and fly.io (hosting).
- **Flows:**
  1. `/` → `GET /api/plans` → cards.
  2. The switch updates `?interval=` on `/`.
  3. "Choose <plan>" → `/checkout?plan=&interval=` → `GET /api/plans` (cached by the server) → summary, or "pick a plan".
- **Ownership:** the candidate owns everything. Stripe and fly.io are external dependencies, and Stripe is reached only through our API.
- **Downstream:**
  - BULU-4 adds `<EmbeddedCheckout/>` to `/checkout` and re-validates plan and interval **server-side** (the trust boundary).
  - Stripe Dashboard **Branding** must be set to D-20's colors in BULU-4 so the Embedded Checkout form matches the page.

## Quality attributes (025), prioritized

1. **Honest money:**
   - every amount comes from `/api/plans` and is formatted from cents, with no amounts in client code;
   - the price shown for an interval is what that interval charges;
   - savings are computed from live amounts and never overstated.
2. **Craft and polish:**
   - an original, coherent identity in CSS-variable tokens;
   - typographic hierarchy and alignment that hold at every width;
   - loading placeholders the same size as the cards, so nothing jumps;
   - no flash of unstyled content.
3. **Accessibility:**
   - full keyboard use with a visible focus ring;
   - the switch is a native radio group;
   - "recommended" is said in text, not only by color;
   - WCAG AA text contrast;
   - `prefers-reduced-motion` respected.
4. **Resilience:** an explicit error state with Retry, never partial cards. A bad `/checkout` URL gets a friendly "pick a plan" page.
5. **Changeability:** copy and amounts edited in Stripe (D-16) appear with no client change. The layout copes with 3–6 features per plan
   and longer descriptions.
6. **Performance:** small bundle (no UI kit), one font file, one API call per page.

## Acceptance criteria (058)

**Example data** (seeded catalog, monthly / annual): Basic $8.99 / $89.99 · Standard $14.99 / $149.99 · Premium $19.99 / $199.99.

- **AC-1: Plans are shown.**
  *Given* `/api/plans` returns the catalog, *when* a visitor opens `/`, *then* they see:
  - a hero with the Bulu wordmark and a headline;
  - three plan cards in the order Basic, Standard, Premium, each with its name, description, feature list and a "Choose <plan>" action;
  - Monthly selected, with each card showing its monthly amount ("$8.99/month");
  - Standard highlighted and labelled "Most popular" in text.
- **AC-2: Annual billing shows the real saving.**
  *Given* the picker is on Monthly, *when* the visitor selects Annual, *then*:
  - each card shows its annual amount as the main price ("$89.99/year");
  - each card shows the monthly equivalent ("$7.50/month") and the dollar saving against 12 monthly payments
    ("Save $17.89 a year"; Standard $29.89; Premium $39.89);
  - the switch shows "Save 16%", worked out from the live amounts and rounded down;
  - the address becomes `/?interval=annual`. Opening that address directly starts on Annual, and selecting Monthly again restores
    the AC-1 view.
- **AC-3: Choosing a plan opens its summary.**
  *Given* Annual is selected, *when* the visitor chooses Standard, *then*:
  - the address is `/checkout?plan=standard&interval=annual`;
  - the page shows an order summary: "Bulu Standard", "$149.99 billed yearly", the monthly equivalent and saving, and its features;
  - there's a "Change plan" link back to `/?interval=annual`.
  The browser's Back button also returns to the picker on Annual.
- **AC-4: A bad checkout link is handled.**
  *Given* a `/checkout` address whose `plan` isn't one of the three or whose `interval` isn't `monthly`/`annual` (including
  missing values), *when* it is opened, *then* the page says that plan isn't available and links to the plans. No price or
  summary is shown.
- **AC-5: Loading.**
  *Given* `/api/plans` hasn't answered yet, *when* `/` or `/checkout` is shown, *then*:
  - placeholders the same size as the content are shown;
  - no amounts or actions are shown;
  - the layout doesn't jump when the data arrives.
- **AC-6: Plans unavailable.**
  *Given* `/api/plans` returns an error (e.g. 503) or the network fails, *when* `/` or `/checkout` is shown, *then*:
  - a message says plans are temporarily unavailable and offers **Try again**;
  - no partial cards or prices are shown;
  - Try again requests the plans again and shows them on success.
- **AC-7: Keyboard and assistive tech.**
  *Given* a keyboard-only visitor:
  - every action can be reached with Tab and shows a visible focus ring;
  - the switch works with the arrow keys;
  - "Choose <plan>" opens the summary with Enter.
  The page also meets these:
  - it has one `h1`;
  - each card is headed by its plan name;
  - the recommended plan is named in text;
  - body and price text meet WCAG AA contrast;
  - transitions are disabled under `prefers-reduced-motion`.
- **AC-8: Responsive.**
  - At 375 px wide, the cards stack in display order with no horizontal scrolling and nothing clipped.
  - At 1280 px wide, the three cards sit side by side with prices and actions aligned across cards.
- **AC-9: Unknown pages.**
  *Given* a client path that doesn't exist (e.g. `/nope`), *when* it is opened, *then* a branded "page not found" view links
  back to the plans. `/api/*` keeps returning JSON (BULU-2 AC-7).
- **AC-10: Live.**
  *Given* the deploy, *when* `https://bulu-demo.fly.dev/` is opened, *then* AC-1–AC-9 hold. A direct load or refresh of
  `/checkout?plan=premium&interval=monthly` works. Every amount shown equals live `/api/plans`.

## Out of scope

- The payment form, `POST /api/checkout-sessions` and server-side plan validation (BULU-4). The `/checkout` page here is
  the summary plus a reserved area for the form.
- Stripe Dashboard Branding settings (BULU-4, using D-20's colors).
- Success page, Customer Portal (BULU-5/6).
- Poster artwork, title rows, trailers or any fake content library. The picker is the product. A plain hero keeps focus.
- Accounts, sign-in, promo codes, trials, taxes and non-USD currencies (D-5, D-7, D-8).
- A full design system or component library. Only the tokens and components this flow needs.
- End-to-end browser tests in CI (roadmap "with more time"). The UI is verified with a real browser at two widths (`/story-check`).

## Open questions

- None blocking. U1 (hero copy) and U2 (the font) are proposed in the plan, and the user can change either.

## Decisions (to append to `docs/decisions.md` on approval)

- **D-20: Bulu's identity is "night + coral".**
  - **Palette:**
    - background `#0E0B1F`, card surface `#1A1533`;
    - text `#F4F1FF`, muted text `#A9A3C7`;
    - coral accent `#FF6B5A` for actions and the recommended plan;
    - amber focus ring `#FFD166`.
  - **Tokens:** all colors, spacing, radii and type sizes are CSS variables in one tokens file.
  - **Font:** one open-license variable font, self-hosted as woff2. No CDN and no new npm dependency.
  - BULU-4 sets the Stripe Dashboard Branding to the same colors.
  - **Why:** the dark theme reads as "streaming" at a glance, and coral is clearly not Hulu's green (CLAUDE.md). A self-hosted font gives the
    same look on every device without a third-party request.
  - **Rejected:** a light theme with violet; the system font stack, which renders differently per OS; a UI kit, which looks generic (architecture).
- **D-21: Prices lead with what is charged, and savings are never overstated.**
  - The main price for an interval is the amount that interval bills ("$89.99/year").
  - Annual also shows the monthly equivalent and the dollar saving against 12 monthly payments, computed from the live amounts.
  - The percentage is rounded **down**: 16.6% shows as "Save 16%", not the roadmap's "~17%".
  - The client holds no amounts.
  - **Why:** an honest checkout is a Stripe value and a trust signal. "~17%" would round 16.6% up.
- **D-22: BULU-3 owns routing and the `/checkout` order summary.**
  - `react-router` (already in the architecture) handles `/`, `/checkout` and a not-found view.
  - The interval lives in the URL (`/?interval=annual`), so links, Back and "Change plan" keep it.
  - `/checkout` checks `plan` and `interval` against `/api/plans` for **display only**. BULU-4 validates them again server-side before creating
    a Checkout Session.
  - **Why:** the live site never has a dead end between stories, and BULU-4 only adds the payment form.
- **D-23: A custom picker, not Stripe's Pricing Table.**
  - **Why:**
    - the Pricing Table sends customers to Stripe-hosted Checkout and documents no embedded mode, which conflicts with D-6;
    - it creates the Checkout Sessions itself, so the demo wouldn't show our own Checkout Sessions API integration (a hard requirement);
    - its layout can't be controlled.
  - **Noted for the demo:** it's the right no-code choice for a business without engineers.
