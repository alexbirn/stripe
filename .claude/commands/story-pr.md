---
description: Generate commit message(s) and GitHub PR title/description for a finished Bulu story, and harvest note-worthy decisions. Writes to progress.md. Doesn't commit, push, or open the PR.
argument-hint: <BULU-<n> key>
---

# /story-pr

Story: `$ARGUMENTS`. Folder: `docs/stories/$ARGUMENTS/`. Produce ready-to-paste text. **Don't commit, push or
open the PR.** The user does that (the global rule is enforced by a hook).

## Inputs

`spec.md`, `<key>.plan.md`, `progress.md` (including the latest `/story-check` result), `git diff Develop --stat`
and the diff. If the latest `/story-check` has unresolved issues, list them first and ask whether to continue.

## Output

**Commit message(s):** `<key>: <summary>`, one per logical change, with a short body when the *why* isn't obvious.

**PR title:** `<key>: <summary>`

**PR description:**

```markdown
## Summary
<1–3 sentences: what the customer can now do>

## Changes
- <grouped by client / server / shared / docs>

## Decisions
- <D-n links from docs/decisions.md made in this story, one line each>

## How to test
- npm install && npm run dev → http://localhost:5173
- <exact steps, test card 4242 4242 4242 4242, any Stripe CLI command (stripe listen …)>

## Acceptance criteria
- [x] AC-1 <short>, verified by <test/check/manual step>

## Screenshots
<if UI changed>
```

**Note material:** 1–3 bullets for the submission note (what was built, a judgment call, how AI was used
in this story: which agents and skills, and where you overrode them).

Append everything to `progress.md` under a dated "PR text" heading, then print it.
