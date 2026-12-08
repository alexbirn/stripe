# BULU-7: Polish pass + submission — progress

- **Key:** BULU-7 · **Title:** Polish pass + submission · **Roadmap:** M3 (submission)
- **Started:** 2026-12-08 · **Branch:** `feature/BULU-7-polish-submission`, cut from `Develop` (45551db; matches `main` and origin)
- **Spec:** `spec.md`, Approved 2026-12-08 · **New decisions:** D-32, D-33 (appended to `docs/decisions.md`)

## Decisions made in /story-start (question → answer)

1. Where does the submission note live? → **Outside the repo**, in a gitignored `submission/note.md` (D-32).
2. Is the demo script committed? → **No, kept private** in `submission/demo-script.md` (D-32).
3. Stripe test data before the meeting? → **Keep the history** as demo material (D-33).

## Constraint

The test payments in the whole-flow check run on a local production build (localhost), because card entry on the fly.dev host isn't allowed for the agent. The live URL is checked read-only, and the user makes one live 4242 payment.

## Open questions

- ~~A1~~ **Settled** (docs.stripe.com/testing, 2026-12-08): `4242…` succeeds, `4000 0000 0000 0002` declines, `4000 0025 0000 3155` asks for 3D Secure.
- A4: whether renaming the sandbox changes the name the portal shows.

## /story-plan (2026-12-08)

- `BULU-7.plan.md` was **approved by the user on 2026-12-08**. No `design.md`.
- **Groups:**
  - **G1, find:** my whole-flow check (V1) and the user's `/code-review` (CR).
  - **G2, fix and write (plinth-no-java):** accepted fixes, README, `.gitignore`, `architecture.md`.
  - **G3, private documents (me):** the note and the demo script.
  - **G4, live (user, then me):** deploy, sandbox rename, one live payment, a payment-method rehearsal, then my final check.

## Next

1. Commit the spec, plan, ticket, progress and `docs/decisions.md`.
2. G1: V1 (my whole-flow check) and `/code-review` (run by the user).
