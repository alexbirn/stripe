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

## 2026-12-06: /story-plan

- No `design.md`: every decision was made in the spec (D-13–D-15). No slicing (30m story).
- A3 was checked empirically: Vite 8 inlines a `VITE_` variable taken from the process env with no `.env` present.
- The plan was approved when the user committed it (7384f66) and ran `/implement-spec`. The status line was updated after G1 so the tree stayed clean for the gate.

## 2026-12-06: /implement-spec G1 (T1–T5)

`plinth-tech-lead` handed the group to `plinth-no-java`. Skills: `053-design-simple-rules` applied; Java skills skipped (non-Java stack).
The main session reviewed every file afterwards.

- **New files:** `Dockerfile` (node:24-slim, two stages, non-root, `CMD node dist/server/index.js`), `.dockerignore`, and `fly.toml`
  (`flyctl config validate`: valid). The README has a Deploy section.
- **`npm run typecheck` / `npm run build`:** pass.
- **T5 local container results:**

  | Check | Result |
  |---|---|
  | `/` | 200 html |
  | `/api/health` | 200 `{"status":"ok"}` |
  | `/checkout` | 200 index.html |
  | `/api/nope` | 404 |
  | `ls -a /app` | `dist node_modules package*.json`, no `.env` |
  | runs as `node` | yes |
  | `sk_` in bundle | 0 |

- Docker warned `SecretsUsedInArgOrEnv` about the build arg. It's a false positive: publishable keys are public (D-13).
- **Deviation 1: AC-5's "bundle contains `pk_test_`" clause.** It can't pass yet, because no client code reads the key, so Vite
  doesn't inline it. A throwaway probe build that read the key did contain it, so the pipeline works.
  **User decision:** defer that clause to BULU-4. The spec AC-5, plan T6 and the roadmap BULU-4 entry were amended.
- **Deviation 2: `.env.example` was missing.** The user deleted it on purpose in f80a4f2 and doesn't want it back. The README now lists
  the two variables inline. The `!.env.example` exceptions were dropped from `.gitignore`/`.dockerignore`, and `CLAUDE.md` and
  `/story-check` wording were updated. T4's webhook-secret cleanup is moot.

## 2026-12-06: G2 (manual), U2 `fly launch`

- App `bulu-demo` was created (A1 resolved: the name was free). Hostname `bulu-demo.fly.dev`.
- **Surprise:** despite `--copy-config`, launch rewrote `fly.toml`. It dropped `[build.args]` and our comments, and changed quotes and
  key order. It also generated `.github/workflows/fly-deploy.yml` (auto-deploy on push to main).
  The main session restored the committed `fly.toml` with `git checkout`. The workflow is pending the user's decision (CI is out
  of scope in the spec). The README setup order is now: launch → restore `fly.toml` → paste the publishable key.
- **U3 surprise:** `fly secrets import` rejected `"﻿STRIPE_SECRET_KEY"`. `.env` has no BOM (first bytes checked); PowerShell added
  it when piping to a native exe because `$OutputEncoding` was UTF-8 with a BOM. Fix: `$OutputEncoding = [System.Text.UTF8Encoding]::new($false)`
  before the pipe. Added to the README's step 3.

## Next

1. The user commits the G1 changes.
2. G2 (manual): U1 paste the pk into `fly.toml` → U2 `fly launch …` → U3 `fly secrets import` → U4 `fly deploy --ha=false`.
3. `/implement-spec docs/stories/BULU-1/BULU-1.plan.md G3` (T6 live checks), then T7.
