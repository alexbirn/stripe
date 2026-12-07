# BULU-1: Deploy the walking skeleton to fly.io — progress

- **Key:** BULU-1 · **Roadmap:** M1 · **Estimate:** 30m
- **Branch:** `feature/BULU-1-fly-deploy` (from `Develop`, D-15)
- **Spec:** Approved 2026-12-06

## 2026-12-06: /story-start

- Lenses were applied proportionally. This is an infrastructure-only story, so 022 (root cause) was skipped as not a bug.
  021/023/024/025 were condensed into the spec.
- fly.io facts were verified against docs.fly.io (configuration reference, `flyctl launch`) rather than memory:
  - `--ha` defaults to 2 machines;
  - `[build.args]` are build-time only;
  - health checks need a 2xx response.
- Questions and answers:
  1. How does the publishable key reach the deployed client? → committed in `fly.toml [build.args]` (**D-13**).
  2. Machine sizing? → 1 always-on Machine, `--ha=false`, `min_machines_running = 1` (**D-14**).
  3. App name and region? → `bulu-demo` in `iad`, falling back to `bulu-stream-demo` if the name is taken.
  4. Branching? → feature branches off `Develop` (**D-15**). Updated `CLAUDE.md`, `/story-start`, `/story-check` and `/story-pr`.
- Housekeeping carried onto this branch (uncommitted): roadmap and architecture marked Approved; D-9–D-12 marked Accepted;
  `CLAUDE.md` now points to the `stripe:stripe-docs` and `stripe:stripe-best-practices` skills.

## Open questions

- None blocking. A1 (whether the app name is free) resolves at `fly launch`.

## Next

`/story-plan BULU-1`
