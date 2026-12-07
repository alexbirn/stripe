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

## Next

G2/U1 (user): `npm run dev` → review http://localhost:5173 (look, copy, the interpretations above), ask for tweaks, then commit G1 and `fly deploy`.
Then G3/T8 browser verification in the main session.
