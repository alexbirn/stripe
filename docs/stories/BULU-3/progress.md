# BULU-3: Plan picker — progress

- **Key:** BULU-3 · **Roadmap:** M2 · **Estimate:** 60m
- **Branch:** `feature/BULU-3-plan-picker` (from `Develop` at 2445f5b; D-15). **Not created yet:** the tree was dirty (see below).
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

- U1: hero headline and supporting copy (proposed in the plan).
- U2: which variable font (e.g. Inter or Manrope; proposed in the plan with its license file).

## Next

Commit the BULU-2 `progress.md` (the tree must be clean), create `feature/BULU-3-plan-picker` from `Develop`, then `/story-plan BULU-3`.
