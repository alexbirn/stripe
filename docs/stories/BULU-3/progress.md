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

## Next

User: commit + `fly deploy`. Then `/story-check BULU-3` (which re-checks live) and `/story-pr BULU-3`.
