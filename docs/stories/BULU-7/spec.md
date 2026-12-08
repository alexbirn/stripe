# BULU-7: Polish pass + submission — Functional Specification

Status: Approved (2026-12-08)
Date: 2026-12-08 · Estimate: 45m · Roadmap: M3 (submission) · Decisions: D-3, D-8, D-10, D-15, D-26 (+ new D-32, D-33 below)

## Summary

Make the live demo, the README and the submission note tell one coherent story:

1. **Polish pass:** check the whole flow on https://bulu-demo.fly.dev, on desktop and mobile:
   - plan picker → Embedded Checkout → verified success page → Customer Portal → back;
   - the loading and error states along the way.

   Then run one `/code-review` over the whole app, and fix what earns its place.
2. **README:** rewrite it reviewer-first, covering:
   - the live URL and what to try, with test cards;
   - how to run it with your own keys (`npm run seed`);
   - links to the architecture and the decision log.
3. **Submission note:** a 1–2 page draft built from `docs/decisions.md` and the story progress logs (the business · what was built ·
   what I'd do with more time · how AI was used). The user edits the final voice.
4. **Demo script:** a run sheet for the meeting: the flow, then the Dashboard (customers, subscriptions, invoices), then toggling a payment method.

The note and the demo script are **private working files**, kept out of the repo (D-32).

## User story

As the **candidate**, I want the live demo, README and note to tell one coherent story, so that reviewers see the decisions, not just
the code.

## Framing (021)

- **Problem:** every requirement is built and live, but the submission isn't ready yet.
  - The README still says "the full write-up will be added here".
  - There's no note and no meeting script.
  - The whole flow hasn't been checked end to end since BULU-6 changed the success page.
- **Current state:**
  - all four brief requirements are met (monthly and annual; sensible payment methods; Checkout Sessions; a verified success page), plus the Portal;
  - 197 tests;
  - decisions D-1 to D-31.
- **Desired state:**
  - a reviewer opening the README knows within a minute what to click and which card to use;
  - the note explains the judgment calls;
  - the user can run the meeting from a script.
- **Stakeholders:** reviewers (craft and judgment); the user (the meeting next week).
- **Success:** the brief's submission list: a live URL that reviewers can use, the code in a repo, and a 1–2 page note. Plus the ACs below.

## Assumptions & unknowns (023)

| # | Item | Type | Impact if wrong | Confidence | Validation |
|---|---|---|---|---|---|
| A1 | Stripe's test cards: `4242 4242 4242 4242` (succeeds), `4000 0000 0000 0002` (declined), `4000 0025 0000 3155` (requires 3D Secure authentication) | Assumption | Medium (the README misleads reviewers) | High for 4242 and 0002 (used in BULU-4 and BULU-5); medium for 3155 | The plan checks it with the `stripe:test-cards` skill and docs.stripe.com/testing |
| A2 | Toggling a payment method in Dashboard → Settings → Payment methods changes what Embedded Checkout offers on the next session, with no code change or deploy (D-26) | Assumption | Medium (a demo moment) | High (Checkout uses dynamic payment methods; no `payment_method_types` is passed) | The user rehearses it once before the meeting (U-task) |
| A3 | I can't enter card details on the fly.dev host, because my test-card rule covers only localhost. So the end-to-end payment walkthrough runs on a local production build against the same test account. On the live URL I check everything else, read-only, and the user makes one live 4242 payment | Constraint | Low | Verified (BULU-6) | AC-1 |
| A4 | The portal shows the sandbox's name ("Bulu sandbox"), not the public business name | Assumption | Low (cosmetic) | Medium | The user renames the sandbox, then V-check |

## Context (024)

- **Touches:**
  - README, `docs/architecture.md` (only if out of date), `.gitignore` (the private folder);
  - small UI or code fixes from the review;
  - the private `submission/` folder.
- **Stripe:** Dashboard only: the sandbox name and a payment-method toggle rehearsal. No API changes.
- **fly.io:** a redeploy only if fixes land.

## Quality attributes (025), prioritized

1. **Coherence:** the README, the note and the live app agree, with the same names, prices and decisions (D-n). Nothing is claimed that isn't built.
2. **Craft:**
   - the whole flow looks deliberate at 1280 and 375 px;
   - no dead ends, no console errors, no placeholder copy ("will be added here", "TODO").
3. **Reviewer friction:** a reviewer needs no keys or setup to try it live. Running it locally takes a `.env` file and three commands.
4. **Safety:**
   - no secrets in the repo or the note;
   - the publishable key in `fly.toml` stays the only key (D-13);
   - the private files are gitignored.

## Acceptance criteria (058)

- **AC-1: Whole-flow check.**
  - *Given* the deployed app, *when* the flow is walked at 1280 and 375 px:
    - pick a plan and interval → `/checkout` → pay with 4242 → `/return` success → Manage subscription → portal → back;
    - a declined card shows Stripe's inline error;
    - `/return` with a bad id shows not-found.
  - *Then* each screen renders without console errors or overflow, and each finding is logged with a decision (fix now / with more time / no change).
  - The payment steps run on the local production build (A3). The rest run live.
- **AC-2: Code review.** *Given* `/code-review` over the whole app, *then* every finding has a decision recorded in `progress.md`, and the accepted fixes pass
  typecheck, tests and build.
- **AC-3: README is reviewer-first.** *Given* a reviewer opens the repo, *then* the README starts with:
  - the live URL;
  - a short "try it" path: pick a plan → pay → success → Manage subscription;
  - the test cards (success, decline, 3D Secure), with any future expiry, any CVC and any ZIP;
  - a note that it's test mode and nothing is charged.

  It then covers:
  - **run locally** with your own test keys (`.env` → `npm install` → `npm run seed` → `npm run dev`);
  - deploy;
  - links to `docs/architecture.md`, `docs/decisions.md` and `docs/stories/`.

  The placeholder ("will be added here") is gone. Every command in it works as written.
- **AC-4: Submission note draft.** *Given* `submission/note.md`, *then* it covers the brief's four headings (the business · what I built · what I'd do with
  more time · how I used AI) in at most about 2 pages. Every claim traces to a D-n, a story log or the live app. "With more time" includes the roadmap's
  parked list. It is gitignored.
- **AC-5: Demo script.** *Given* `submission/demo-script.md`, *then* it lists, in order:
  - the customer flow on the live URL, with what to say at each step;
  - the Dashboard: the customer, subscription and invoices, naming the existing examples (a proration invoice and a pending cancel);
  - toggling a payment method and showing Checkout change with no deploy;
  - the Customer Portal;
  - likely questions with short answers (webhooks, accounts, tax, international).

  It's gitignored.
- **AC-6: Repo hygiene.**
  - `git status` shows no private files;
  - a secrets grep over the tracked files finds only the `pk_test_` key in `fly.toml` and placeholders;
  - no placeholder copy in the app or the README.
- **AC-7: Live and consistent.** *Given* the final deploy, the live app matches the README's "try it" steps, and the portal shows "Bulu" (after the user's sandbox
  rename, if Stripe allows it).

## Out of scope

- New features, including everything in the roadmap's parked "with more time" list (they go in the note instead).
- Cleaning the Stripe test data. The history is kept as demo material (user's answer).
- Writing the note's final voice (the user's), or exporting and submitting it.
- e2e tests and CI.

## Open questions

- None blocking. A1 (the 3D Secure test card) is checked in the plan, and A4 (whether a sandbox rename changes the portal) during verification.

## Decisions (to append to `docs/decisions.md` on approval)

- **D-32: The submission note and the demo script are private working files.**
  - They live in a gitignored `submission/` folder at the repo root.
  - The repo stays code plus the decision trail (D-3). The note is submitted separately, and the script is meeting prep.
  - **Why:** the user's choice. The note duplicates the decision log, and a reviewer reads the note anyway.
- **D-33 (process, recorded): Test data is kept.** The Stripe test account keeps the verification history (a proration invoice, a scheduled downgrade, a
  pending cancel) as demo material, and the demo script names it. **Rejected:** a clean slate before the meeting.
