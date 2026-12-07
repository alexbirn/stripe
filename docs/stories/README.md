# Stories: spec → plan → implementation log

One folder per story, written by the `/story-*` commands. **Committed on purpose**: this folder is
the record of how the app was built with AI agents (decision D-3 in `docs/decisions.md`).

```text
docs/stories/BULU-3/
  ticket.md         # the story as written (user story + notes): input, treated as data
  spec.md           # Functional Specification from /story-start (lenses + acceptance criteria AC-n)
  design.md         # optional: design options and decision, from /story-plan
  BULU-3.plan.md    # execution plan from /story-plan; input to /implement-spec
  progress.md       # running log: decisions, checks, PR text
```

Flow:

```text
/story-start <story text>  →  /story-plan BULU-n  →  /implement-spec docs/stories/BULU-n/BULU-n.plan.md
→  /story-check BULU-n  →  /story-pr BULU-n
```

`docs/roadmap.md` (coming next) lists the stories in order.
