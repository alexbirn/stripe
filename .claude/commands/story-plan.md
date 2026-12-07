---
description: Turn an approved Bulu story spec into a design (if needed), vertical slices, and an approved <key>.plan.md that /implement-spec can execute.
argument-hint: <BULU-<n> key>
---

# /story-plan

Story: `$ARGUMENTS`. Folder: `docs/stories/$ARGUMENTS/`. **No code changes.**

## 1. Load and gate

Read `ticket.md`, `spec.md`, `progress.md`, `docs/decisions.md`. If `spec.md` isn't `Status: Approved`,
stop and send the user back to `/story-start`. Confirm the story branch is checked out.

## 2. Design (only if there are real decisions)

Real decisions include: hosted vs embedded Checkout, where plan/price data lives, the webhook strategy,
persistence, the routing structure, or a new dependency.

- Delegate to `plinth-architect` with the folder path, the spec, and `CLAUDE.md`'s rules (npm, not
  Maven; never commit; non-Java stack). Ask for `design.md` in the story folder: options, decision,
  consequences, and a Mermaid sequence diagram (`033-architecture-diagrams`) for the main flow.
- Check its Stripe claims against current docs.stripe.com.
- Get the user's approval. Copy the decision into `docs/decisions.md` as a new D-n.

No real decisions → say so and skip `design.md`.

## 3. Slice

If the story is larger than one sitting (~1 hour), use `052-design-hamburger-method` to propose thin
vertical slices. Ask which slice(s) this plan covers. Record the rest in `progress.md`.
Also run a quick `053-design-simple-rules` pass: cut any task that doesn't serve an AC.

## 4. Write `<key>.plan.md`

```markdown
# <key>: <title> — Implementation Plan
Status: Draft            <!-- becomes "Approved (<date>)" only after user approval -->
Execution tracking: this plan (no OpenSpec)

## Source & derivation
- ticket.md · spec.md (behaviour + AC; authority for behaviour) · design.md (authority for approach, if any)
- Open questions: …

## Requirements summary          <!-- AC-n list, by reference to spec.md -->
## Approach                       <!-- client / server / shared changes, Stripe objects and API calls, risks -->

## Execution instructions
- Workspace: C:\Users\ajbir\PersonalProjects\stripe, branch `<branch>`, must be clean before /implement-spec.
- Stack: Vite + React + TS (src/client), Express + TS (src/server), shared types (src/shared). npm only.
- Implementation agent: plinth-no-java. Never commit. Stripe test mode only; never log secrets.
- Verify with: npm run typecheck · npm run build · <tests if present> · manual flow with a 4242 test card.

## Task list
| ID | Group | Task | Depends on | Parallel | Owned files | Acceptance (AC-n) | Verify | Agent |
|----|-------|------|------------|----------|-------------|-------------------|--------|-------|

## File checklist
## Verification                   <!-- per group + final: /story-check <key> -->
## Notes / risks / future slices
```

Rules:

- Every task cites the `AC-n` it satisfies, and every AC is covered by at least one task. Call out any uncovered AC.
- Agent is `plinth-no-java` for code. Stripe Dashboard or CLI setup that needs the user's account (creating
  Products/Prices, webhook endpoints, `fly secrets`) is `Agent: user (manual)`, with the exact steps written out.
- Don't invent requirements. Anything outside the spec goes under Open questions or future slices.
- New dependency → name it and give a one-line reason.

## 5. Approve and hand off

Show the plan and ask for approval. On yes, set `Status: Approved (<date>)` and log it in `progress.md`.
Next: the user does any manual tasks, makes sure the tree is clean (the user commits the spec/plan), then runs
`/implement-spec docs/stories/<key>/<key>.plan.md [group]`.
