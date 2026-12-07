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

- U3 is done (the user confirmed it; the method wasn't stated). Retrying the pipe after the `$OutputEncoding` fix still produced the BOM error, so the
  `fly secrets set --stage "STRIPE_SECRET_KEY=$(...)"` fallback was offered. The README's step 3 still describes the pipe and should switch to the fallback.
  U4 `fly deploy --ha=false` succeeded. The user committed `.github/workflows/fly-deploy.yml` (1f59cc1), so it's kept. The README still
  says to delete it, which `/story-check` will reconcile.

## 2026-12-06: /implement-spec G3 (T6 live verification)

`plinth-tech-lead` handed the checks to `plinth-no-java`. They were read-only (curl and read-only flyctl), with no skills applied since there was
no code to change. The main session re-ran health, redirect, 404 and machine list itself.

| AC | Evidence | Status |
|---|---|---|
| AC-1 | `/` returns 200 text/html. The single JS asset `/assets/index-*.js` returns 200. `/api/health` returns ok. The rendered "API: ok" needs a visual check | PASS (visual check: user) |
| AC-2 | `/api/health` returns 200 `{"status":"ok"}`. `servicecheck-00-http-8080` is passing (1/1) | PASS |
| AC-3 | `http://` returns `301` with `location: https://bulu-demo.fly.dev/` | PASS |
| AC-4 | `/checkout` returns 200 text/html (the SPA fallback). `/api/nope` returns 404. Note: Express's default page is HTML, not JSON | PASS |
| AC-5 | 0 `sk_` in the live bundle. `STRIPE_SECRET_KEY` is in `fly secrets list` (digest only). `git grep` finds no sk key. `ls -a /app` shows no `.env` | PASS |
| AC-5 | `pk_test_` present in the bundle | DEFERRED to BULU-4 |
| AC-6 | One Machine, `8745346b02e5d8`, iad, started, shared-cpu-1x/256MB. `min_machines_running = 1` | PASS |
| AC-7 | A plain `fly deploy` from a clean checkout | PENDING (T7, user) |

## 2026-12-06: User confirmations and T7

- AC-1 visual check: the user confirmed https://bulu-demo.fly.dev shows "API: ok".
- T7 (AC-7): the user ran a plain `fly deploy` from the clean branch and it succeeded.
- U3: the user confirmed the `fly secrets set --stage "STRIPE_SECRET_KEY=$(...)"` fallback is what worked.

## 2026-12-06: /story-check

- **Mechanical:** typecheck PASS and build PASS. No `test`/`lint` scripts exist yet. The secrets grep of `git diff Develop` found nothing.
  `STRIPE_SECRET_KEY` isn't read in `src/` yet (BULU-2), and git grep finds no sk key. Hygiene: the only `console.log` is the server's
  startup line, which is intended. No TODOs.
- **Scope:** 17 files vs `Develop`. One file isn't in the plan's checklist: `.github/workflows/fly-deploy.yml` (generated by `fly launch` and committed
  by the user). There are no accidental files (`dist/`, `.env`, logs).
- **UI walk:** not applicable. This story has only the placeholder page; the plan picker, Checkout and success page arrive in BULU-3 to BULU-5.
- **AC evidence:** AC-1 to AC-6 PASS (the G3 table above, plus the user's visual check). AC-7 PASS (T7). The AC-5 `pk_test_` clause is deferred to BULU-4.
- **Issues raised:** (1) the workflow conflicts with the spec scope and the README; (2) README step 3 uses the pipe that fails with a BOM.
  Note: the JSON 404 for unknown `/api` routes is deferred to BULU-2.

## 2026-12-06: /story-check fixes (user approved)

1. The user chose (b): the `.github/workflows/fly-deploy.yml` workflow was removed with `git rm`, and CI auto-deploy stays out of scope.
   The README still tells people to remove the workflow `fly launch` generates.
2. README step 3 now uses `fly secrets set --stage "STRIPE_SECRET_KEY=$(...)"`, with a note on why the pipe is avoided.

## Next

1. The user commits the G1 changes.
2. G2 (manual): U1 paste the pk into `fly.toml` → U2 `fly launch …` → U3 `fly secrets import` → U4 `fly deploy --ha=false`.
3. ~~G3 (T6)~~ done. The user opens https://bulu-demo.fly.dev and confirms "API: ok".
4. T7: run a plain `fly deploy` (no flags) from the clean branch and re-check the page.
5. `/story-check BULU-1`, then `/story-pr BULU-1`.

## 2026-12-06: PR text (/story-pr)

**Commit for the remaining changes** (workflow removal is already staged; README and progress are unstaged):

```text
BULU-1: Drop generated GitHub deploy workflow; fix secret step in README

fly launch generated .github/workflows/fly-deploy.yml. CI auto-deploy is out of scope for
BULU-1, and without a FLY_API_TOKEN every push to main would show a failed run. The README
secret step now uses `fly secrets set`, because piping into `fly secrets import` from
PowerShell prepends a BOM to the secret name.
```

**PR:** `feature/BULU-1-fly-deploy` → `Develop` (D-15). Squash-merge with the PR title as the message if you want one clean commit on `Develop`.

**PR title:** `BULU-1: Deploy the walking skeleton to fly.io`

**PR description:**

```markdown
## Summary
Bulu is live at https://bulu-demo.fly.dev. The placeholder React page and the Express `/api/health` endpoint run on one
always-on fly.io Machine over HTTPS, so every later story ships to and is verified on the URL reviewers will use.
There are no application code changes.

## Changes
- **Deploy:**
  - `Dockerfile`: multi-stage `node:24-slim`, production deps and `dist/` only, runs as non-root `node`.
  - `.dockerignore`: `.env` never enters the build context.
  - `fly.toml`: app `bulu-demo` in `iad`; `[build.args]` carries the publishable key; `/api/health` check; `force_https`; `min_machines_running = 1`.
- **Docs:**
  - README "Deploy (fly.io)" section: one-time setup, including two `fly launch` quirks.
  - README lists the env vars inline, since `.env.example` was removed on purpose.
  - Story folder `docs/stories/BULU-1/`: ticket, spec, plan, progress with evidence.
- **Workflow and housekeeping:** roadmap and architecture approved; branching now goes off `Develop`; `CLAUDE.md` points to the Stripe docs skills.

## Decisions
- D-12: deploy a walking skeleton first.
- D-13: the publishable key is committed in `fly.toml [build.args]`. It's public by design, and Vite inlines it at build time.
  The secret key lives only in `fly secrets`.
- D-14: one always-on Machine in `iad` (`--ha=false`, `min_machines_running = 1`), so reviewers never hit a cold start.
- D-15: feature branches come off `Develop`.

## How to test
- Local: `npm install && npm run dev` → http://localhost:5173 shows "API: ok".
- Container:
  `docker build --build-arg VITE_STRIPE_PUBLISHABLE_KEY=pk_test_x -t bulu:local . && docker run -p 8080:8080 bulu:local`
  → http://localhost:8080
- Live checks:
  - https://bulu-demo.fly.dev shows "API: ok".
  - `curl -sI http://bulu-demo.fly.dev/` returns 301 to https.
  - `/checkout` returns 200 html.
  - `/api/nope` returns 404.
  - `fly machine list -a bulu-demo` shows 1 started Machine in iad.

## Acceptance criteria
- [x] AC-1 Live app shows "API: ok". Verified by curl (page, asset, health) and a visual check by the user.
- [x] AC-2 `/api/health` returns 200 and the fly HTTP check passes (`fly checks list`).
- [x] AC-3 HTTP redirects to HTTPS (`301` to `https://bulu-demo.fly.dev/`).
- [x] AC-4 SPA fallback on `/checkout` returns 200 html; unknown `/api/*` returns 404.
- [x] AC-5 No `sk_` in the live bundle, the repo or the image (`ls -a /app` has no `.env`). `STRIPE_SECRET_KEY` is set as a fly secret.
  The "bundle contains `pk_test_`" clause is **deferred to BULU-4**, because no client code reads the key yet.
- [x] AC-6 Exactly one started Machine in `iad`, with `min_machines_running = 1`.
- [x] AC-7 A plain `fly deploy` from a clean checkout succeeded (T7).

## Screenshots
None. The UI is the unchanged placeholder page.
```

**Note material (submission note):**
- *Judgment:* deployed a do-nothing skeleton before writing any product code (D-12). That surfaced three real hosting issues in
  hour one instead of the last hour:
  - `fly launch` rewrote our `fly.toml` and silently dropped the build args;
  - it generated an unwanted CI workflow;
  - piping a secret into `fly secrets import` from PowerShell prepended a BOM to the secret name.
- *Judgment:* committed the Stripe publishable key, kept the secret key out of the repo, image and bundle, and verified each
  claim against the live deploy. One AC clause was deferred instead of faked when the build tool's behaviour made it untestable yet.
- *AI use:*
  - A spec → plan → `/implement-spec` workflow ported from earlier work.
  - `plinth-tech-lead` coordinated, and `plinth-no-java` wrote and locally tested the Docker and fly config.
  - The main session re-verified agent claims and fly.io docs instead of trusting memory.
  - Human calls: key placement, always-on vs scale-to-zero, keeping or dropping CI, and deferring AC-5's pk clause.
