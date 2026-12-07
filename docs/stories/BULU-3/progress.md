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

## Next

User: commit the spec/plan docs so the tree is clean. Then `/implement-spec docs/stories/BULU-3/BULU-3.plan.md G1`.
