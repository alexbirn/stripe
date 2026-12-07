---
description: Pre-commit check for a Bulu story. Runs typecheck/build/tests, scans for secrets and accidental files, collects acceptance-criteria evidence, and checks the real UI flow. Read-only by default.
argument-hint: <BULU-<n> key>
---

# /story-check

Story: `$ARGUMENTS`. Folder: `docs/stories/$ARGUMENTS/`. Verify the story is complete and demo-quality
before the user commits. **Read-only by default:** propose fixes and apply them only on approval. Never commit.

## 1. Scope

Read `spec.md`, `<key>.plan.md`, `progress.md`. Run `git branch --show-current`, `git status --short`,
`git diff Develop --stat`. Flag changed files that aren't in the plan's file checklist, planned files that are
missing, and accidental files (`dist/`, `.env`, logs, editor files).

## 2. Mechanical checks

- `npm run typecheck`, `npm run build`, plus `npm test` / `npm run lint` if those scripts exist.
- **Secrets:** grep the diff for `sk_test_`, `sk_live_`, `whsec_`, `rk_`. Any hit outside placeholder text (`sk_test_...`) is a blocker.
  Confirm `STRIPE_SECRET_KEY` is only read in `src/server/` and the local seed script (`scripts/`), never in `src/client/`.
- **Trust boundary:** the client sends a plan/interval choice, never a price amount or an arbitrary Price ID the
  server passes through unchecked.
- No leftover `console.log` debugging, TODOs without an owner, or dead code from earlier iterations.

## 3. It works and looks right

Run the app (`npm run dev`, or the `run` skill) and walk the story's flow in a browser where possible
(`claude-in-chrome`): plan picker → Checkout (test card `4242 4242 4242 4242`) → success page. Check loading,
error and cancel states, plus a narrow/mobile viewport. Note anything that looks unpolished. Craft is judged.
If the browser isn't available, say so and give the user the exact manual steps.

## 4. Acceptance-criteria evidence

For each `AC-n`: point to a test, a check, or a manual-verification step you performed (with what you saw).
Otherwise mark it **uncovered**. Uncovered ACs are issues.

## 5. Output and record

1. Pass/fail checklist.
2. AC evidence table.
3. Numbered issues with proposed fixes (the user answers "1) yes 2) no …").
4. Suggest `/code-review` if the diff is non-trivial and hasn't been reviewed.
5. Append a dated summary to `progress.md`.
