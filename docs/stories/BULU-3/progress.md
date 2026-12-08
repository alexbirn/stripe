# BULU-3: Plan picker — progress

- **Key:** BULU-3 · **Roadmap:** M2 · **Estimate:** 60m
- **Branch:** `feature/BULU-3-plan-picker` (from `Develop` at 77da25a; D-15)
- **Spec:** Approved 2026-12-06

## 2026-12-06: /story-start

- The command was invoked with the key only. The story text is the roadmap entry (see `ticket.md`).
- **Lenses** were applied proportionally: 022 skipped (not a bug). 021/023/024/025 are condensed into the spec. The roadmap entry is already
  a well-formed user story, so the 014 questionnaire wasn't run.
- **Stripe fact:** the Stripe CLI isn't installed, so the docs were read by web fetch. docs.stripe.com/payments/checkout/pricing-table: the
  Pricing Table redirects to Stripe-hosted Checkout, documents no embedded mode, allows at most 4 products and offers limited styling → **D-23**.
- **Questions and answers:**
  1. Brand direction? → "night + coral" dark palette (**D-20**).
  2. Font? → one self-hosted open-license variable font, no new npm dependency (**D-20**).
  3. What does `/checkout` show before BULU-4? → BULU-3 adds `react-router` and a validated order summary (**D-22**).
  4. Default interval? → Monthly, with the interval kept in the URL (**D-22**).
- **Decision made in drafting, approved with the spec:** **D-21**. Lead with the amount charged. The saving is computed and rounded down
  ("Save 16%"), not the roadmap's "~17%".
- `cspell.json`: added `WCAG` and `wordmark`. The spec uses US spelling.

## Open questions

- None. U1 and U2 were resolved in `/story-plan` (below).

## 2026-12-06: /story-plan

- No `design.md`: the real decisions (D-20–D-23) were made in the spec. No slicing: one implementation group (G1), then the user's
  review and deploy (G2), then browser verification (G3).
- **Facts checked:**
  - `react-router` 8.5.3, peer `react >=19.2.7`;
  - Manrope variable Latin woff2 is 24.8 KB (Inter is 48.3 KB), under SIL OFL 1.1;
  - D-20 contrast: everything passes AA, except white on coral at 2.8:1, so buttons use night text on coral (6.9:1).
- **Approved by the user with the plan:**
  - new dependency `react-router@^8`;
  - font: Manrope (U2);
  - hero copy (U1);
  - the footer line "Bulu is a fictional service built to demo Stripe Billing. Test mode: no real charges."
- Simple-rules cuts: jsdom component tests, a design-system page, extra animation, an `aria-live` price announcement.

## 2026-12-06: /implement-spec G1 (T1–T7)

`plinth-tech-lead` handed the work to `plinth-no-java` serially.
- **Skills applied:** `053-design-simple-rules`, `054-design-tdd` (`plans.test.ts` and `pricing.test.ts` were written first and seen failing).
- **Main-session check:**
  - re-ran `npm run typecheck`, `npm test` (**52/52**: guard 8, reconcile 5, catalog 13, plans 15 new, pricing 11 new) and `npm run build`;
  - read every changed file;
  - HEAD unchanged (e8fc354);
  - only files from the plan's checklist changed; server/scripts/Dockerfile/fly.toml/vite.config untouched.
- **Build:**
  - JS 265.8 kB (84.2 kB gzip), CSS 9.9 kB (2.9 kB gzip), font 24.8 kB;
  - the built `index.html` preloads the fingerprinted font.
- **Fonts** (downloaded from the plan's URLs):

  | File | Bytes | SHA-256 |
  |---|---|---|
  | `manrope-latin-wght.woff2` | 24,836 | `a30ddcd349703aff7464c34bef3fffdff405ee50c113440d7c8693c02d210972` |
  | `OFL.txt` (SIL OFL 1.1) | 4,387 | `58172e0c0fac2cda8a37b348164bb55e44b0e69051e557e92b1d3f6910141f7b` |

- **react-router 8.5.3:** its declarative API (`BrowserRouter`, `Routes`, `Route`, `Link`, `useSearchParams` with `{ replace }`, `useLocation`) is unchanged.
  No deviation. npm moved `@types/react`, `@types/react-dom` and `csstype` out of dev-only in the lockfile (react-router peer metadata).
- **Dev smoke test (agent):**
  - `/`, `/?interval=annual`, `/checkout?plan=basic&interval=monthly` and `/nope` all return 200 HTML; `/api/plans` returns 200 JSON;
  - server-rendered check of amounts: $8.99/$14.99/$19.99; annual "$89.99/year · $7.50/month · Save $17.89 a year"; "Save 16%".
- **Plan correction (main session):** the plan's `aria-label="Choose Bulu Standard"` on a button that visibly reads "Choose Standard" fails
  WCAG 2.5.3 Label in Name. The `aria-label` was removed and the plan row corrected.
- **Implementer's interpretations, for the G2 review:**
  - `savingPercent` uses the smallest plan's saving;
  - `PriceBlock` has a `billed` variant for the summary;
  - copy the plan didn't fix: checkout `h1` "Review your plan"; unavailable "The link may be out of date. Pick one of our plans to continue." + "See plans";
    404 "This page isn't in our library. The plans are right this way.";
  - an Arial fallback face scaled to Manrope's metrics;
  - extra tokens (`--color-surface-raised`, `--color-border`, `--color-accent-hover`, `--color-highlight-bg`, type sizes).
- **Not yet verified:** anything visual in a real browser (G3/T8).

## 2026-12-06: G2 (user)

- The user reviewed locally, committed G1 (24ad03f) and ran `fly deploy`.

## 2026-12-06: G3 (T8 browser verification, live)

Run on https://bulu-demo.fly.dev with Claude in Chrome, in the main session.
- **Viewport:** the window couldn't be resized and stayed at 1920 px wide, so the exact widths (375, 1280, plus 320) were checked in same-origin iframes of the live site.
- **Loading and error states:** no network throttling was available, so they were produced by overriding `fetch` for `/api/plans` inside an iframe. The server wasn't touched.
- **Screenshots:** `docs/stories/BULU-3/screenshots/`.

| Check | AC | Result |
|---|---|---|
| (a) `/`: order, copy, amounts vs live `/api/plans`, "Most popular", monthly default | AC-1 | Basic/Standard/Premium; $8.99/$14.99/$19.99 = API; only Standard badged; 1 `h1`; Manrope loaded; no console errors. Price, feature and button rows aligned (same y on all 3 cards) |
| (a) Annual | AC-2 | $89.99/$149.99/$199.99 per year; "$7.50/month · Save $17.89 a year", "$12.50 · $29.89", "$16.67 · $39.89"; switch "Save 16%"; URL `/?interval=annual`; buttons don't move |
| (b) Choose → summary → Change plan → Back | AC-3 | `/checkout?plan=standard&interval=annual`: "Bulu Standard", "$149.99 billed yearly", equivalent + saving, features. Change plan → `/?interval=annual` with Annual checked, scrolled to top. Back → the picker on Annual |
| (c) Bad links (fresh loads) | AC-4 | `plan=gold`, `interval=weekly`, `plan=BASIC`, bare `/checkout` → "That plan isn't available", 0 prices, "See plans" |
| (d) Loading (fetch delayed 2.5s) | AC-5 | 3 placeholders, 0 prices, 0 links, `aria-busy=true`. **Placeholder 445 px vs card 449 px tall: a 4 px shift** (issue 2) |
| (e) Error (503 and network failure) | AC-6 | `/` and `/checkout`: "Plans are temporarily unavailable." + Try again; no cards, prices or badge. Try again → plans / summary render |
| (f) Keyboard/a11y | AC-7 | Tab 1 → visible skip link; amber ring on the switch and the buttons; → arrow selects Annual; Enter on "Choose Basic" opens the summary. Buttons night on coral; no `aria-label`; reduced-motion rule present |
| (g) 375 px / 1280 px | AC-8 | 375: stacked, no horizontal scroll, nothing overflowing. 1280: 3 × 347 px cards, price and button offsets identical. **320 px (beyond the AC): the switch (305 px) overflows → horizontal scroll** (issue 1) |
| (h) `/nope` | AC-9 | Branded "Page not found" + "See plans"; title "Bulu · Page not found" |
| (i) Live direct load | AC-10 | Fresh load of `/checkout?plan=premium&interval=monthly` → Premium summary "$19.99 billed monthly". All of the above ran on the live URL |

**Polish issues found (none fail an AC outright):**
1. Below about 340 px the billing switch overflows the page.
2. The loading placeholder is 4 px shorter than a real card (AC-5 "doesn't jump").
3. The page content shifts about 6 px sideways between `/` (scrollbar) and `/checkout` (no scrollbar); `scrollbar-gutter: stable` fixes it.

## 2026-12-06: G3 polish fixes (issues 1–3, approved by the user)

- **(1)** `.toggle` gets `max-width: 100%`, and options use `--space-3` inline padding at ≤ 400 px. The switch is 257 px at 320/375 px, with no horizontal scroll at 320 px.
- **(2)** The placeholder now matches the card it stands in for:
  - lines are exactly one body line (the margins derive from `--leading-normal`, and a grid parent stops them collapsing);
  - the title is the plan name's line box;
  - side by side (≥ 900 px), the header reserves the badge height and the description reserves two lines (`skeleton--wide-only`).
  - Measured locally: at 1280 px the placeholder vs card is 448.5 vs 448.6 px with identical row offsets, monthly and annual; the footer doesn't move.
  - At 375/320 px the first card (in view) matches exactly. Later cards grow below the fold when the real copy loads.
- **(3)** `html { scrollbar-gutter: stable; }`
- typecheck and build pass; `npm test` 52/52. Screenshot: `screenshots/07-narrow-320-375-after-fixes.jpg`.
- **Needs:** commit + `fly deploy`, then a quick live re-check.

## 2026-12-07: /code-review fixes

- **State before the fixes:** the polish fixes were committed (0ec1395), merged to `Develop`/`main`, pushed and deployed. The live site serves the new CSS.
- **Findings:** `/code-review` (over the last two commits) returned 6. The user approved 1–4 and declined 5–6.
- **(1) `usePlans` could stay on "loading" forever.** If the shared request finished between render and the effect, the effect returned early.
  Now it sets the cached plans as ready.
- **(2) The `/checkout` placeholder jumped.**
  - The desktop-only placeholder rules (second description line, badge-height header) also hit the single summary placeholder. They're now scoped to `.plans`.
  - Also fixed: the summary placeholder ended in a 48 px button shape, but the summary ends in a one-line "Change plan" link. Measured placeholder vs summary:
    1280 px 382.8 vs 382.9, 375 px 369.6 vs 369.7. Plans grid unchanged (448.5 vs 448.6).
- **(3) Back always scrolled to the top.** The scroll-to-top is now skipped for POP navigations (`useNavigationType`), so the browser restores the position.
  Measured: scrolled 186 → choose Premium (0 on `/checkout`) → Back → 186.
- **(4) "Change plan"** links to `/` for monthly and `/?interval=annual` for annual, the same addresses the picker uses.
- **Declined:**
  - (5) a bad `/checkout` link still fetches the plans (hooks can't be conditional; the server caches);
  - (6) `Math.ceil` for the monthly equivalent (nearest cent is the honest display, and it changes no current price).
- **Verification:** typecheck and build pass; `npm test` 52/52. No unit test for (1): it needs a DOM test environment, which the plan ruled out. The fix is two lines and was read.
  Browser checks (2)–(4) ran on the local dev server.

## 2026-12-07: /story-check

- **Scope:**
  - The story is already in `Develop`/`main` (41ea8a5, pushed), so it was checked over `e8fc354..HEAD`. Everything is in the plan's file checklist (plus the G3 screenshots).
  - No accidental files are tracked.
  - The live site serves the same JS/CSS hashes as the local build of HEAD.
- **Mechanical:**
  - typecheck, `npm test` 52/52 and build pass;
  - no keys in the diff, and `src/client` reads no env;
  - the client's only network call is `GET /api/plans`, so it never sends an amount or a Price ID;
  - no debug output or TODOs, and every new export is used.
- **Live re-check after the last two fix commits** (Claude in Chrome; widths via iframes):
  - picker at 1280/375/320, monthly and annual: amounts equal `/api/plans`, savings as specified, "Save 16%", one "Most popular", one `h1`,
    aligned buttons at 1280, and no horizontal scroll (the switch is 257 px at 320);
  - bad links (`gold`, `weekly`, bare) → "That plan isn't available", 0 prices;
  - `/nope` → 404 view;
  - direct loads of the Premium monthly and Basic annual summaries;
  - "Change plan" → `/` for monthly, `/?interval=annual` for annual;
  - error + Try again on `/` and `/checkout`. Placeholder vs real height: plans 448.5/448.6 (1280) and 392.8/392.9 (375);
    checkout 382.8/382.9 and 369.6/369.7. No links while loading;
  - keyboard: Tab×3 → switch, → Annual, Tab → "Choose Basic" (amber ring), Enter → summary;
  - Back: 186 → summary at 0 → Back → 186. No console errors.
- **AC coverage:** AC-1–AC-10 all evidenced (see the G3 table + this re-check). None uncovered.
- **Issue raised:** `docs/architecture.md` is stale in two places that predate BULU-3:
  - it says `/api/plans` merges copy from `src/shared/plans.ts`, which D-16 superseded;
  - it says "auto stop/start" machines, which D-14 and the BULU-2 `fly.toml` fix superseded.
  Proposed for BULU-7's docs pass. **Fixed now at the user's request:**
  - the `/api/plans` row (copy and amounts from Stripe, D-16; 5-minute cache with stale fallback, D-18);
  - the Catalog heading and intro (seeded from `scripts/catalog.ts`, then Stripe is the source of truth);
  - the deployment line (one always-on Machine, D-14).
- `/code-review` done (2026-12-07); fixes applied.

## Next

`/story-pr BULU-3`.

## 2026-12-07: PR text

The story was already merged by fast-forward into `Develop` and `main` (41ea8a5, pushed). This text is for the record and for an optional
retrospective PR. Left to commit: `docs/architecture.md` and this file.

### Commit message

```text
BULU-3: Fix stale architecture notes and record story check

architecture.md predated D-14/D-16: /api/plans now reads copy and amounts
from Stripe, and fly runs one always-on Machine. Adds the /story-check
evidence and PR text to the BULU-3 progress log.
```

### PR title

`BULU-3: Plan picker with monthly/annual billing and checkout summary`

### PR description

```markdown
## Summary
Visitors can now compare Bulu's three plans, switch between monthly and annual billing, and see the exact amount charged and
the real annual saving. Choosing a plan opens a validated order summary at `/checkout`, where BULU-4 adds Embedded Checkout.

## Changes
- **Client** (`src/client/`):
  - **Pages:** `react-router` with `/` (hero, Monthly/Annual switch, 3 plan cards), `/checkout` (order summary + reserved payment panel), and a branded not-found view.
  - **Prices:** every amount comes from `/api/plans`. Annual leads with the yearly charge, then the monthly equivalent and the dollar saving.
    The switch shows "Save 16%", computed from live amounts and rounded down (`pricing.ts`).
  - **URL state:** the interval lives in the address (`/?interval=annual`), so Back and "Change plan" keep it. Back restores the scroll position.
  - **States:**
    - loading placeholders sized to the real cards (no layout jump);
    - "Plans are temporarily unavailable" + Try again;
    - "That plan isn't available" for bad checkout links.
  - **Design system:**
    - "night + coral" tokens in CSS variables;
    - self-hosted Manrope (24.8 KB, SIL OFL);
    - subgrid alignment across cards;
    - skip link, amber focus ring, native radio switch;
    - reduced-motion support; `scrollbar-gutter: stable`.
  - `index.html`: favicon, theme-color, font preload, no white flash.
- **Shared:** `isPlanId` / `isInterval` guards (BULU-4's server reuses them to validate checkout input).
- **Server:** unchanged.
- **Docs:** D-20–D-23; spec, plan, progress and screenshots in `docs/stories/BULU-3/`; `architecture.md` brought up to date.

## Decisions
- D-20: Bulu's identity is "night + coral", with one self-hosted variable font.
- D-21: prices lead with what is charged, and savings are computed and never overstated ("Save 16%", not "~17%").
- D-22: BULU-3 owns routing and the `/checkout` summary. Display-only validation; BULU-4 re-validates server-side.
- D-23: a custom picker, not Stripe's Pricing Table (hosted-only redirect, no embedded mode, no own Checkout Sessions call).

## How to test
- `npm install && npm run dev` → http://localhost:5173 (needs a seeded test catalog: `npm run seed`)
- `/`: three cards with monthly prices, Standard marked "Most popular". Switch to Annual → $89.99/$149.99/$199.99 per year, savings $17.89/$29.89/$39.89, URL `/?interval=annual`
- Choose Standard → `/checkout?plan=standard&interval=annual` summary. "Change plan" and Back return to the picker on Annual
- `/checkout?plan=gold&interval=monthly` → "That plan isn't available". `/nope` → branded 404
- Keyboard only: Tab to the switch, arrow keys, Tab to "Choose …", Enter
- Narrow the window to 375 px: the cards stack with no horizontal scroll
- `npm run typecheck && npm test && npm run build` → 52 tests pass
- Live: https://bulu-demo.fly.dev
- No payment in this story (test card 4242 4242 4242 4242 arrives with BULU-4)

## Acceptance criteria
- [x] AC-1 Plans shown in order with live amounts and "Most popular": verified by a live browser check vs `/api/plans` at 1280/375/320 px
- [x] AC-2 Annual shows the charge, monthly equivalent, $ saving and "Save 16%": verified by `pricing.test.ts` and the live browser check
- [x] AC-3 Choose → summary; Change plan and Back keep the interval: verified by a live click and keyboard walk, plus the Back scroll position (186 → 186)
- [x] AC-4 Bad checkout links → "That plan isn't available": verified by `plans.test.ts` guards and live fresh loads (`gold`, `weekly`, bare)
- [x] AC-5 Loading placeholders, no jump: verified by live measurements (placeholder vs real within 0.1 px on both pages, 1280 and 375)
- [x] AC-6 Error + Try again, no partial cards: verified live with `/api/plans` forced to 503 and network failure in an iframe
- [x] AC-7 Keyboard and a11y: verified by a live Tab/arrow/Enter walk, the amber focus ring, one `h1`, AA contrast (computed), and the reduced-motion rule
- [x] AC-8 375 px / 1280 px: verified live with no horizontal scroll at 375/320 and aligned cards at 1280
- [x] AC-9 Branded 404: verified live at `/nope`
- [x] AC-10 Live: all of the above on bulu-demo.fly.dev, including direct loads of `/checkout` links

## Screenshots
See `docs/stories/BULU-3/screenshots/`: desktop monthly and annual, checkout summary, plan unavailable, mobile 375, loading placeholders,
narrow 320/375.
```

### Note material

- **Built:** a branded plan picker where every amount comes from Stripe, with honest annual pricing (the charge first, the real dollar saving,
  "Save 16%" rounded down), every state designed (loading, error, bad link, 404), and keyboard, mobile and reduced-motion support.
- **Judgment calls:**
  - a custom picker instead of Stripe's no-code Pricing Table, because the brief requires our own Checkout Sessions integration and D-6 chose Embedded Checkout;
  - the URL carries the interval;
  - placeholders are measured to match the real cards to the pixel.
- **AI use:**
  - `/story-start` and `/story-plan` for the spec and plan, with Stripe docs checked for the Pricing Table;
  - `plinth-tech-lead` → `plinth-no-java` implemented G1 with TDD on the pricing helpers;
  - the main session verified every AC live in Chrome.
  - **Overrides:**
    - the main session removed an `aria-label` the plan itself prescribed, because it broke WCAG 2.5.3;
    - browser measurement found the loading placeholders jumping 4 px on desktop and 22 px on mobile, and they were fixed;
    - `/code-review` found a never-ending-loading race and a Back-scroll bug. The user accepted 4 fixes and declined 2 nits.
