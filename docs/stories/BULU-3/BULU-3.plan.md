# BULU-3: Plan picker — Implementation Plan
Status: Approved (2026-12-06)
Execution tracking: this plan (no OpenSpec)

## Source & derivation
- `ticket.md`: the roadmap entry. `spec.md` (Approved 2026-12-06) is the authority for behavior, AC-1…AC-10.
- No `design.md`. The story's real decisions were made and approved in the spec:
  - D-20 identity;
  - D-21 price display;
  - D-22 routing and `/checkout` summary;
  - D-23 no Pricing Table.
  D-16 and D-18 are background.
- **Facts checked 2026-12-06:**
  - `npm view react-router`: 8.5.3, peer `react >=19.2.7`.
  - Font: Manrope variable, Latin subset, weights 200–800, **24.8 KB** woff2 at `cdn.jsdelivr.net/fontsource/fonts/manrope:vf@latest/latin-wght-normal.woff2`
    (Inter would be 48.3 KB). License: SIL OFL 1.1, at `raw.githubusercontent.com/google/fonts/main/ofl/manrope/OFL.txt`.
  - **D-20 contrast (WCAG):**
    - text on background 17.4:1; muted on card 7.3:1; coral on card 6.3:1; amber focus ring on card 12.2:1;
    - **white on coral is 2.8:1, which fails.** So buttons use night text on coral (6.9:1).
- No Stripe API calls in this story. The client reads `/api/plans` only.
- **Open questions:** U1 and U2 are proposed below for approval with the plan.

### Proposed copy (U1) and font (U2)

- **Font (U2):** Manrope (variable, 24.8 KB). It's geometric and friendly, with more personality than Inter, at half the size.
- **Hero (U1):**
  - Eyebrow: "Plans for every screen"
  - `h1`: "Stories worth staying up for."
  - Supporting line: "Every plan includes the full Bulu library. Pick how you watch, and change plans or cancel anytime."
  - The "change or cancel" claim is delivered by the Customer Portal in BULU-6. If BULU-6 is cut, drop that clause.
- **Footer (one line, approved 2026-12-06):** "Bulu is a fictional service built to demo Stripe Billing. Test mode: no real charges."
  - **Why:** reviewers and the meeting audience know the cards are test cards.
  - No AC requires it. The user approved it with the plan.
- **Checkout placeholder panel (replaced in BULU-4):** "Secure payment by Stripe loads here." This reserves the space so BULU-4 doesn't re-flow the layout.

## Requirements summary
AC-1 plans shown (order, copy, monthly default, "Most popular") · AC-2 annual: charged amount, monthly equivalent, $ saving,
"Save 16%", `?interval=annual` · AC-3 choose → `/checkout` summary, Change plan, Back · AC-4 bad checkout link · AC-5 loading
placeholders, no jump · AC-6 error + Try again · AC-7 keyboard/a11y · AC-8 375 px / 1280 px · AC-9 branded not-found · AC-10 live.

## Approach

**New dependency:** `react-router@^8` (runtime). Three URL-addressable views and query state (`?interval=`), already in the architecture
(D-22). No other dependencies: no UI kit, no CSS framework, no component-testing library.

**Shared (`src/shared/plans.ts`):** add the type guards `isPlanId(value): value is PlanId` and `isInterval(value): value is Interval`.
- `/checkout` uses them now to read its URL. BULU-4's server reuses them to validate the POST body.
- Pure, and unit-tested.

**Client structure (`src/client/`):**

| File | Purpose |
|---|---|
| `main.tsx` | `BrowserRouter` + `App`; imports `styles/tokens.css`, `styles/app.css` |
| `App.tsx` | `Layout` (header wordmark, `<main>`, footer) + routes: `/` → `PlansPage`, `/checkout` → `CheckoutPage`, `*` → `NotFoundPage`. Scrolls to the top on a path change |
| `api.ts` | `fetchPlans(): Promise<PlansResponse>`. A non-2xx response or network error throws. No retries |
| `usePlans.ts` | `{ state: 'loading' \| 'error' \| 'ready', plans?, retry }`. Keeps the successful result for the session (a module-level promise), so `/` → `/checkout` doesn't flash placeholders. A failure clears it, and `retry` refetches |
| `pricing.ts` | Pure money helpers (D-21), formatted with `Intl.NumberFormat('en-US', { style: 'currency', currency })`: `formatMoney(money)`; `monthlyEquivalent(annual)` (cents ÷ 12, rounded to the cent); `annualSaving(plan)` (12 × monthly − annual, in cents); `savingPercent(plans)` (floor of the smallest plan's %, so the switch never overstates; `null` if no plan saves) |
| `pages/PlansPage.tsx` | Hero, `BillingToggle`, three `PlanCard`s, or placeholders / `ErrorState`. Reads and writes `?interval` with `useSearchParams`. A missing or invalid value means `monthly`. Monthly removes the param; switching uses `replace` so Back isn't filled with toggles |
| `pages/CheckoutPage.tsx` | Reads `plan` and `interval`, guards them with `isPlanId`/`isInterval`, finds the plan in `/api/plans`. Shows the summary (name, `PriceBlock`, features, "Change plan" → `/?interval=<interval>`) plus the reserved payment panel. Otherwise shows "That plan isn't available" + a link to the plans (AC-4). Loading and error states are the same as `/` |
| `pages/NotFoundPage.tsx` | Branded "page not found" + a link to `/` (AC-9) |
| `components/BillingToggle.tsx` | A `<fieldset>` with a visually hidden `<legend>` and two native radio inputs styled as a segmented control, so arrow keys work natively (AC-7). The Annual option carries the "Save N%" badge from `savingPercent`, or no badge when it's `null` |
| `components/PlanCard.tsx` | An `article` headed by the plan name (`h2`). "Most popular" is a text badge, plus the coral border, when `recommended` is true. Then the description, `PriceBlock`, feature list (`ul`), and a "Choose <short name>" `Link` styled as a button. The short name is `name` minus the leading "Bulu " (which is in the Stripe copy). No `aria-label`: the accessible name must contain the visible text (WCAG 2.5.3), and the card heading gives the context (corrected during G1) |
| `components/PriceBlock.tsx` | Monthly: "$8.99" + "/month". Annual: "$89.99" + "/year", then "$7.50/month · Save $17.89 a year". Used by both the card and the summary, so the two always agree |
| `components/PlanCardSkeleton.tsx` | Same box model as `PlanCard`, shimmer disabled under `prefers-reduced-motion`. It shows no amounts or actions (AC-5) |
| `components/ErrorState.tsx` | "Plans are temporarily unavailable." + a **Try again** button (AC-6) that calls `retry` and moves focus to the region (`aria-live="polite"`) |
| `styles/tokens.css` | D-20 tokens: colors, type scale (`clamp()`), spacing, radii, shadow, focus ring, motion durations. `@font-face` Manrope with `font-display: swap` and a metric-matched system fallback |
| `styles/app.css` | Reset, layout, components (BEM-ish class names, plain CSS). Cards use a CSS grid with `grid-template-rows: subgrid` from 900 px up, so prices and buttons line up across cards whatever the copy length (AC-8). A single column below 900 px |
| `assets/fonts/manrope-latin-wght.woff2` + `assets/fonts/OFL.txt` | The self-hosted font and its license. Referenced via `url()` so Vite fingerprints it |

- **Document titles:** React 19 `<title>` in each page ("Bulu · Choose your plan", "Bulu · Checkout", "Bulu · Page not found").
- **`index.html`:**
  - `lang="en"`, `<meta name="theme-color" content="#0E0B1F">`, a meta description;
  - an inline SVG favicon (coral "b" on night) via a `data:` URL, which avoids the default `/favicon.ico` 404;
  - `<link rel="preload">` for the font, plus the background color inline on `<html>` so there's no white flash before CSS loads.
- **Accessibility (AC-7):**
  - a skip link to `<main>`;
  - one `h1` per page;
  - `:focus-visible` uses the amber ring (12.2:1);
  - buttons are night on coral (6.9:1);
  - `@media (prefers-reduced-motion: reduce)` disables transitions and the shimmer.
- **Server:** no change. The existing SPA fallback (`/^(?!\/api\/).*/`) already serves `index.html` for `/checkout` and `/nope` in production.
  Vite dev does the same by default.

**Tests (vitest, node):**
- `src/client/pricing.test.ts`:
  - formatting ($8.99, $199.99, $0.50);
  - monthly equivalent (8999 → $7.50; 19999 → $16.67);
  - saving (Basic 1789, Standard 2989, Premium 3989);
  - percent floor (the catalog → 16; mixed 16.6 % / 20 % → 16; no saving → `null`).
- `src/shared/plans.test.ts`: the guards accept the 3 plans / 2 intervals and reject `'gold'`, `'weekly'`, `''`, `null`, `'BASIC'`.

Component behavior (rendering, routing, keyboard) is verified in a real browser at two widths (G3), not with jsdom, which would add 3 dev deps for
little. E2E in CI stays under "with more time".

**Risks:**
- **react-router v8 is new.** The implementer checks the installed package's exports before writing routes (`BrowserRouter`, `Routes`, `Route`,
  `Link`, `useSearchParams`, `useLocation`). If declarative mode changed, use the documented equivalent and note it.
- **`subgrid`** is supported in all current evergreen browsers. Without it, the fallback is a plain column layout where alignment may differ slightly.
- **Copy length:** Stripe copy is editable (D-16). The cards must not break with 6 features or a two-line description (QA 5). G3 checks this
  with a temporary DevTools edit, not a Dashboard change.

## Execution instructions
- Workspace: `C:\Users\ajbir\PersonalProjects\stripe`, branch `feature/BULU-3-plan-picker`. It must be clean before `/implement-spec`.
- Stack: Vite + React + TS (`src/client`), Express + TS (`src/server`, untouched), shared (`src/shared`). npm only.
- Implementation agent: `plinth-no-java`. Never commit. No Stripe calls are needed. Never read or print `.env`.
- **Font download:** fetch the two files from the URLs under Source & derivation. Record their sizes and SHA-256 in `progress.md`.
- Verify with: `npm run typecheck` · `npm test` · `npm run build` · `npm run dev` + browser at 375 px and 1280 px (G3).
  No test card in this story; checkout payment is BULU-4.

## Task list
| ID | Group | Task | Depends on | Parallel | Owned files | Acceptance (AC-n) | Verify | Agent |
|----|-------|------|------------|----------|-------------|-------------------|--------|-------|
| T1 | G1 | Add `react-router@^8` and check its declarative API in the installed types | — | — | `package.json`, `package-lock.json` | AC-3, AC-9 (enables) | `npm ls react-router` | plinth-no-java |
| T2 | G1 | `isPlanId` / `isInterval` guards + tests | — | with T1 | `src/shared/plans.ts`, `src/shared/plans.test.ts` | AC-4 | `npm test` | plinth-no-java |
| T3 | G1 | `pricing.ts` helpers (D-21) + tests written first | — | with T1 | `src/client/pricing.ts`, `src/client/pricing.test.ts` | AC-1, AC-2 | `npm test` | plinth-no-java |
| T4 | G1 | Design system: font files + license, `tokens.css`, `app.css` base/layout, `index.html` head (favicon, theme-color, preload, no white flash) | — | with T1 | `src/client/assets/fonts/*`, `src/client/styles/*`, `index.html` | AC-1, AC-7, AC-8 | build; G3 visual | plinth-no-java |
| T5 | G1 | `api.ts` + `usePlans.ts` (session cache, retry) | T2 | — | `src/client/api.ts`, `src/client/usePlans.ts` | AC-5, AC-6 | typecheck | plinth-no-java |
| T6 | G1 | Components: `PriceBlock`, `BillingToggle`, `PlanCard`, `PlanCardSkeleton`, `ErrorState` | T3, T4 | — | `src/client/components/*` | AC-1, AC-2, AC-5, AC-6, AC-7 | typecheck; G3 | plinth-no-java |
| T7 | G1 | Routing + pages: `main.tsx`, `App.tsx` (layout, skip link, scroll to top, routes), `PlansPage` (hero, `?interval`), `CheckoutPage` (summary, guards, reserved panel), `NotFoundPage`; remove the placeholder health check | T1, T5, T6 | — | `src/client/main.tsx`, `src/client/App.tsx`, `src/client/pages/*` | AC-1–AC-9 | typecheck, build; G3 | plinth-no-java |
| U1 | G2 | Review the look and copy locally (`npm run dev`), ask for tweaks, then commit G1 and `fly deploy` | G1 | — | none | AC-10 | deploy succeeds | user (manual) |
| T8 | G3 | Browser verification (main session, `claude-in-chrome`), locally then live, at 375 px and 1280 px. (a) AC-1/2 every amount against `/api/plans`; (b) AC-3 choose → summary → Change plan → Back; (c) AC-4 `?plan=gold`, `?interval=weekly`, no params; (d) AC-5 throttled network; (e) AC-6 block `/api/plans` (DevTools) → error → unblock → Try again; (f) AC-7 Tab/arrow/Enter walk, focus ring, one `h1`, reduced motion; (g) AC-8 no horizontal scroll at 375, aligned at 1280, a 6-feature card via DevTools; (h) AC-9 `/nope`; (i) AC-10 live direct load of `/checkout?plan=premium&interval=monthly`. Screenshots in `docs/stories/BULU-3/` | U1 | — | screenshots only | AC-1–AC-10 | evidence table in `progress.md` | main session |

AC coverage:
- AC-1 (T3, T4, T6, T7, T8a)
- AC-2 (T3, T6, T7, T8a)
- AC-3 (T1, T7, T8b)
- AC-4 (T2, T7, T8c)
- AC-5 (T5, T6, T8d)
- AC-6 (T5, T6, T8e)
- AC-7 (T4, T6, T7, T8f)
- AC-8 (T4, T8g)
- AC-9 (T1, T7, T8h)
- AC-10 (U1, T8i)

**No AC is uncovered.**

Simple-rules pass (053):
- **Cut:** component tests with jsdom, a design-system page, toggle animation beyond a short CSS transition, an `aria-live` price announcement.
- **Kept:** each remaining task serves an AC. The footer line has no AC. The user approved it with the plan.

## File checklist
- **New:**
  - `src/shared/plans.test.ts`;
  - `src/client/{api.ts, usePlans.ts, pricing.ts, pricing.test.ts}`;
  - `src/client/pages/{PlansPage, CheckoutPage, NotFoundPage}.tsx`;
  - `src/client/components/{PriceBlock, BillingToggle, PlanCard, PlanCardSkeleton, ErrorState}.tsx`;
  - `src/client/styles/{tokens, app}.css`;
  - `src/client/assets/fonts/{manrope-latin-wght.woff2, OFL.txt}`;
  - G3 screenshots.
- **Modified:** `src/client/main.tsx`, `src/client/App.tsx`, `src/shared/plans.ts`, `index.html`, `package.json`, `package-lock.json`.
- **Not modified:** `src/server/**`, `scripts/**`, Dockerfile, `fly.toml`, `vite.config.ts`.

## Verification
- **G1:** `npm run typecheck`, `npm test` (existing 26 + new), `npm run build`. A quick `npm run dev` smoke test: `/`, `/?interval=annual`, `/checkout?plan=basic&interval=monthly`, `/nope` render.
- **G2:** the user's visual review and the deploy.
- **G3:** the T8 evidence table + screenshots. Then `/code-review`, `/story-check BULU-3`, `/story-pr BULU-3`.

## Notes / risks / future slices
- **BULU-4** builds on this:
  - it replaces the reserved panel in `CheckoutPage` with `<EmbeddedCheckout/>`;
  - it reuses `isPlanId`/`isInterval` server-side;
  - it sets the Stripe Dashboard Branding to D-20's colors (background `#0E0B1F`, accent `#FF6B5A`).
- **BULU-5/6** reuse `Layout`, `PriceBlock`, `ErrorState` and the tokens.
- **With more time:** Playwright e2e in CI (picker → checkout at two widths); visual-regression screenshots; a light-theme variant via `prefers-color-scheme`.
