# BULU-7: Polish pass + submission — Implementation Plan

Status: Approved (2026-12-08)
Execution tracking: this plan (no OpenSpec)

## Source & derivation

- **Sources:**
  - `ticket.md`.
  - `spec.md`, Approved 2026-12-08: the authority for behaviour and the ACs.
  - `docs/decisions.md`: D-1 to D-33, especially D-3, D-13, D-26, D-32 and D-33.
- **No `design.md`.** There are no architectural decisions. Where the private files live (D-32) and what happens to the test data (D-33) were settled in the spec.
- **Stripe facts** (docs.stripe.com/testing, read 2026-12-08):
  - `4242 4242 4242 4242` always succeeds;
  - `4000 0000 0000 0002` is a generic decline;
  - `4000 0025 0000 3155` requires 3D Secure authentication on session, and once set up for future payments its off-session renewals don't.

  The README uses these three. This settles spec A1.
- **Open question:** A4 (whether a sandbox rename changes the portal's name) is settled in G4.

## Requirements summary

| AC | What it covers |
|---|---|
| AC-1 | Whole-flow check at 1280 and 375 px, with each finding given a decision |
| AC-2 | Every `/code-review` finding has a decision, and the fixes pass the checks |
| AC-3 | README is reviewer-first: live URL, try-it path, test cards, run locally, links; no placeholder |
| AC-4 | `submission/note.md`: four headings, about 2 pages or less, claims traceable, gitignored |
| AC-5 | `submission/demo-script.md`: flow, Dashboard examples, payment-method toggle, portal, questions and answers; gitignored |
| AC-6 | Repo hygiene: no private files tracked, secrets grep clean, no placeholder copy |
| AC-7 | Live app matches the README; the portal name says "Bulu" if Stripe allows it |

## Approach

The order is: **find first** (G1), **then fix and write** (G2), **then the private documents** (G3), **then live** (G4).

### G1: Find (Claude main, plus the user's `/code-review`)

- **V1, whole-flow check:**
  - **Local production build** on `localhost:4455` (same test account; see the constraint in the spec):
    - `/` at 1280 and 375;
    - pick each interval;
    - `/checkout` for 2 plans;
    - a 4000…0002 decline, inline;
    - a 4242 payment → `/return`;
    - Manage subscription → portal → back.
  - **Live** at `bulu-demo.fly.dev`, read-only:
    - the same screens without paying;
    - `/return` with a bad id and with an existing session;
    - `/api/health`;
    - the console clean on every screen;
    - no horizontal overflow at 375.
  - Each finding is logged in `progress.md` as F-n with a proposal (fix now, with more time, or no change). The user decides.
- **CR, code review:** the user runs `/code-review` over the whole app. A whole-repo review is the user's call, since it costs more than a diff review. Findings are logged as R-n with proposals, and the user decides.

### G2: Fix and write (plinth-no-java)

- **T1, fixes:** the F-n and R-n items the user accepted, each with its test where there's logic.
- **T2, README rewrite** (AC-3). Same facts as today, reordered for a reviewer:
  1. **Bulu, in one line, plus the live URL.**
  2. **Try it (no setup), as a short numbered path:**
     - pick a plan and Monthly/Annual;
     - pay with `4242 4242 4242 4242` (any future date, any CVC, any ZIP);
     - the success page reads Stripe back;
     - Manage subscription → switch or cancel in the portal → back.
  3. **A test-card table:** success / decline `4000 0000 0000 0002` / 3D Secure `4000 0025 0000 3155`. It's test mode, so nothing is charged.
  4. **What's inside:** 4–5 bullets, each tied to a D-n:
     - Checkout Sessions with embedded UI;
     - server-decided prices;
     - a verified success page;
     - the portal configured in code;
     - no webhooks or DB, deliberately.
  5. **Run locally:** today's block, with keys from the user's own test account. Note that `npm run seed` creates everything, including the portal.
  6. **Deploy (fly.io):** today's section, unchanged.
  7. **Repo guide:** add links to `docs/architecture.md`, `docs/decisions.md` and `docs/stories/`.

  No placeholder copy. Every command is unchanged or checked.
- **T3, `.gitignore`:** add `submission/` with a one-line comment (D-32).
- **T4, `docs/architecture.md` freshness:**
  - Main flow: add the portal steps.
  - Server: `POST /api/portal-sessions`; the session summary reads the live subscription (D-31).
  - Catalog: the seed also configures the portal (D-29).
  - "Deliberately not built": align it with the roadmap's parked list.
  - Change only what's stale.

### G3: Private documents (Claude main; gitignored, so no clean-tree concern)

- **T5, `submission/note.md`** (AC-4), about 2 pages of Markdown, under the brief's four headings:
  1. **The business:** Bulu, the plans and prices, US/USD, and why streaming.
  2. **What I built:** the requirement path and the judgment calls, each citing D-n:
     - embedded Checkout (D-6);
     - prices in Stripe by lookup key, seeded (D-9, D-16, D-17);
     - the server decides the Price (D-25);
     - success means Stripe says paid (D-27);
     - payment methods (D-26);
     - the one extra, the Portal (D-8, D-29, D-30, D-31);
     - no DB or webhooks (D-5, D-10).
  3. **With more time:** the roadmap's parked list, plus:
     - D-11's production answer (sign-in);
     - account time-zone support (D-31 amendment);
     - a "Changes to X on date" line.
  4. **How I used AI:**
     - the story workflow (spec → plan → implement → check → review → PR);
     - which agents and skills;
     - where I overrode them (examples from the progress logs' note material);
     - what I verified by hand.
- **T6, `submission/demo-script.md`** (AC-5):
  - a 10–15 minute run sheet: the customer flow, with talking points at each step;
  - the Dashboard: Customers → the BULU-6 test customer (proration invoice, pending cancel) → Subscriptions → Invoices;
  - payment methods: switch one off in Settings and reload `/checkout` to show it gone;
  - the portal;
  - likely questions with short answers.

### G4: Live (user, then Claude main)

- **U1, deploy:** `fly deploy` after G2 is committed.
- **U2, sandbox name:** rename the sandbox, so the portal stops saying "Bulu sandbox":
  - Dashboard → the account/sandbox switcher (top left) → **Manage sandboxes** → ⋯ on this sandbox → **Rename** → "Bulu".
  - If there's no rename option, skip it and keep it as a known cosmetic issue.
- **U3, live payment:** one live 4242 payment on bulu-demo.fly.dev, to confirm the deployed flow end to end.
- **U4, rehearsal:** switch one payment method (e.g. Cash App Pay) off, reload `/checkout`, then switch it back on.
- **V2, final live check** (AC-6, AC-7):
  - each README "try it" step against the live site (read-only);
  - the portal name;
  - `git status` and `git ls-files` show nothing from `submission/`;
  - a secrets grep over tracked files finds only `pk_test_` in `fly.toml` and placeholders;
  - the evidence is logged.

### Risks

- A whole-repo `/code-review` may return more than fits in the budget. Anything not small goes under "with more time".
- The README and the note could drift from the app. V2 checks the README, and T5 cites each claim.

## Execution instructions

- **Workspace:** C:\Users\ajbir\PersonalProjects\stripe, branch `feature/BULU-7-polish-submission`. It must be clean before `/implement-spec` G2, so commit the spec, plan and G1 notes first.
- **Stack:** Vite + React + TS (`src/client`), Express + TS (`src/server`), shared (`src/shared`), scripts. npm only. No new dependency.
- **Implementation agent:** `plinth-no-java` for G2.
  - Never commit.
  - Stripe test mode only. No Stripe calls from agents, except read-only probes by Claude main.
  - Never print secrets or customer emails.
- **Verify with:** `npm run typecheck`, `npm test` (197 today), `npm run build`, and the manual flow with a 4242 test card (on localhost).
- **Commit messages:** `BULU-7: <summary>` (agreed after the BULU-6 review).
- **Line endings:** CRLF.

## Task list

| ID | Group | Task | Depends on | Parallel | Owned files | Acceptance (AC-n) | Verify | Agent |
|----|-------|------|------------|----------|-------------|-------------------|--------|-------|
| V1 | G1 | Whole-flow check, local and live, at 1280 and 375; log F-n with proposals | — | with CR | `docs/stories/BULU-7/progress.md`, `screenshots/` | AC-1 | evidence logged | Claude (main) |
| CR | G1 | `/code-review` over the whole app; log R-n with proposals | — | with V1 | `progress.md` | AC-2 | the user's decisions recorded | user (runs it), Claude (triage) |
| T1 | G2 | Accepted F-n and R-n fixes | V1, CR, the user's answers | — | as each fix needs | AC-1, AC-2 | typecheck, test, build | plinth-no-java |
| T2 | G2 | README rewrite as in Approach | V1 | with T3, T4 | `README.md` | AC-3, AC-6 | read; commands checked | plinth-no-java |
| T3 | G2 | `.gitignore`: `submission/` | — | with T2 | `.gitignore` | AC-4, AC-5, AC-6 | `git check-ignore submission/note.md` | plinth-no-java |
| T4 | G2 | `docs/architecture.md` freshness pass | — | with T2 | `docs/architecture.md` | AC-3, AC-7 | read | plinth-no-java |
| T5 | G3 | Draft `submission/note.md` | G2 | with T6 | `submission/note.md` (ignored) | AC-4 | at most ~2 pages; every claim cites D-n or a log | Claude (main) |
| T6 | G3 | Draft `submission/demo-script.md` | G2 | with T5 | `submission/demo-script.md` (ignored) | AC-5 | read through | Claude (main) |
| U1 | G4 | `fly deploy` | G2 committed | — | — | AC-7 | `/api/health` | user (manual) |
| U2 | G4 | Rename the sandbox to "Bulu" (steps in Approach) | — | — | — | AC-7 | portal header | user (manual) |
| U3 | G4 | One live 4242 payment on bulu-demo.fly.dev | U1 | — | — | AC-1, AC-7 | the success page | user (manual) |
| U4 | G4 | Rehearse switching a payment method off and on in the Dashboard | — | — | — | AC-5 | Checkout changes on reload | user (manual) |
| V2 | G4 | Final live check and hygiene (as in Approach); log evidence | U1–U3, G3 | — | `progress.md` | AC-6, AC-7 | evidence logged | Claude (main) |

AC coverage:

| AC | Covered by |
|---|---|
| AC-1 | V1, T1, U3 |
| AC-2 | CR, T1 |
| AC-3 | T2, T4 |
| AC-4 | T3, T5 |
| AC-5 | T3, T6, U4 |
| AC-6 | T2, T3, V2 |
| AC-7 | T4, U1–U3, V2 |

None is uncovered.

## File checklist

- `README.md`, `.gitignore`, `docs/architecture.md` (modified)
- Fix files from T1 (to be decided after G1)
- `docs/stories/BULU-7/progress.md`, `docs/stories/BULU-7/screenshots/*`
- `submission/note.md`, `submission/demo-script.md` (new, **ignored**)

## Verification

- **G1:** findings logged with decisions.
- **G2:**
  - typecheck, tests and build;
  - `git check-ignore -v submission/note.md` confirms the folder is ignored;
  - the README is read through, and its commands are unchanged or checked.
- **G3:** each note claim cites D-n or a log; the length is about 2 pages or less.
- **G4:** the V2 evidence.
- **Final:** `/story-check BULU-7`, then `/story-pr BULU-7`. A second `/code-review` only if T1 changed code substantially.

## Notes / risks / future slices

- **Estimate:** about 45 min of user time (the review triage, the manual steps and editing the note's voice). The agent work runs alongside.
- **Not built** (spec Out of scope): new features, test-data cleanup, e2e or CI, the note's final voice and its submission.
