# BULU-1: Deploy the walking skeleton to fly.io — Implementation Plan
Status: Approved (2026-12-06)
Execution tracking: this plan (no OpenSpec)

## Source & derivation
- `ticket.md`: the roadmap entry. `spec.md` (Approved 2026-12-06) is the authority for behaviour and AC-1…AC-7.
- No `design.md`. The story's decisions were all made in the spec: D-13 (publishable key in `fly.toml [build.args]`),
  D-14 (one always-on Machine in `iad`), D-15 (branch off `Develop`). Nothing architectural remains.
- Facts relied on, verified 2026-12-06:
  - From docs.fly.io/reference/configuration and docs.fly.io/flyctl/launch:
    - `[build.args]` are build-time only;
    - `--ha` defaults to 2 Machines;
    - checks need a 2xx;
    - `--copy-config` reuses an existing fly.toml;
    - `fly launch --no-deploy` still creates the app.
  - Empirically: Vite 8 inlines a `VITE_` variable taken from the **process env** with no `.env` present (spec A3). That's what a Docker `ARG` provides.
- Open questions: none.

## Requirements summary
AC-1 live page shows "API: ok" · AC-2 `/api/health` 200 and fly check passing · AC-3 HTTP→HTTPS · AC-4 SPA fallback and API 404 ·
AC-5 key placement (pk in bundle, no sk anywhere outside fly secrets, no `.env` in image) · AC-6 one always-on Machine in `iad` ·
AC-7 a plain `fly deploy` from a clean checkout works, and the README documents it.

## Approach
- **No application code changes.** `src/server/index.ts` already does what AC-2 and AC-4 need in production mode:
  - `GET /api/health`;
  - static `dist/client`;
  - a non-`/api/` fallback to `index.html`;
  - Express's default 404 for unknown `/api/*`.
  
  Port comes from `PORT`.
- **Dockerfile (multi-stage, `node:24-slim`, matching local Node 24):**
  - **build stage:** `npm ci` and `ARG VITE_STRIPE_PUBLISHABLE_KEY`, then `npm run build`. The ARG is visible as an env var to that `RUN`.
  - **runtime stage:** `NODE_ENV=production`, `npm ci --omit=dev`, copy `dist/`, run as the non-root `node` user, `EXPOSE 8080`, then
    `CMD ["node", "dist/server/index.js"]` (not `npm start`: no npm wrapper process, and signals reach Node directly).
- **.dockerignore** keeps secrets and bulk out of the build context: `.env`, `.env.*` (except `.env.example`), `node_modules`, `dist`,
  `.git`, `.claude`, `docs`, `*.log`. Because the context never contains `.env`, no layer can.
- **fly.toml** (authored here; `fly launch` reuses it via `--copy-config`):
  - `app = "bulu-demo"`, `primary_region = "iad"`;
  - `[build.args] VITE_STRIPE_PUBLISHABLE_KEY` (the value is pasted by the user, D-13);
  - `[env] NODE_ENV = "production"`, `PORT = "8080"`;
  - `[http_service]`: `internal_port = 8080`, `force_https = true`, `auto_stop_machines = "stop"`, `auto_start_machines = true`, `min_machines_running = 1`;
  - `[[http_service.checks]]`: GET `/api/health`, grace `10s`, interval `30s`, timeout `5s`;
  - `[[vm]]`: `shared-cpu-1x`, `256mb`.
- **Secret key** goes from `.env` to `fly secrets import` via a pipe, so it never appears in shell history or on screen.
- **Cleanup in scope** (spec "Out of scope" note): remove the unused `STRIPE_WEBHOOK_SECRET` from `.env.example` (D-10).
- **No new dependencies.**
- **Risks:**
  - `npm ci` in Docker may warn about esbuild's blocked postinstall. It's harmless: esbuild ships its binary as a platform package (seen locally).
  - `fly launch` may still try to rewrite `fly.toml`. U2 diffs it afterwards.
  - The app name could be taken. Fallback: `bulu-stream-demo`, then update `fly.toml`, the README and the spec URLs.

## Execution instructions
- Workspace: `C:\Users\ajbir\PersonalProjects\stripe`, branch `feature/BULU-1-fly-deploy`. It must be clean before `/implement-spec`.
- Stack: Vite + React + TS (`src/client`), Express + TS (`src/server`). npm only. Docker 29 is available locally.
- Implementation agent: `plinth-no-java`. Never commit.
- **Never read, print or copy `.env` values.** The agent writes a placeholder for the publishable key, and the user fills it in.
- flyctl in Git Bash: `~/.fly/bin/flyctl.exe`. In PowerShell it's `fly`.
- Verify with `npm run typecheck`, `npm run build`, a local `docker build` + `docker run`, then the G3 live checks.

## Task list
| ID | Group | Task | Depends on | Parallel | Owned files | Acceptance (AC-n) | Verify | Agent |
|----|-------|------|------------|----------|-------------|-------------------|--------|-------|
| T1 | G1 | Multi-stage `Dockerfile` as in Approach | — | with T2–T4 | `Dockerfile` | AC-1, AC-2, AC-4, AC-5, AC-7 | `docker build --build-arg VITE_STRIPE_PUBLISHABLE_KEY=pk_test_LOCALPROBE -t bulu:local .` succeeds | plinth-no-java |
| T2 | G1 | `.dockerignore` as in Approach | — | yes | `.dockerignore` | AC-5 | the T5 check shows no `.env` in the image | plinth-no-java |
| T3 | G1 | `fly.toml` as in Approach, with `VITE_STRIPE_PUBLISHABLE_KEY = "pk_test_REPLACE_WITH_YOUR_PUBLISHABLE_KEY"` and a comment pointing to D-13 | — | yes | `fly.toml` | AC-2, AC-3, AC-6, AC-7 | TOML parses: `flyctl.exe config validate` (needs no app) or a manual review | plinth-no-java |
| T4 | G1 | ~~Remove `STRIPE_WEBHOOK_SECRET` from `.env.example`~~ (moot: the file was deleted on purpose; README lists the vars). README "Deploy (fly.io)" section: one-time `fly launch` flags, `fly secrets import`, `fly deploy`, the live URL `https://bulu-demo.fly.dev` | — | yes | `.env.example`, `README.md` | AC-7 | review | plinth-no-java |
| T5 | G1 | Local container check: `docker run -d -p 8080:8080 -e PORT=8080 bulu:local`. curl `/` (200 and `<div id="root">`), `/api/health` (200 JSON), `/checkout` (200 index.html), `/api/nope` (404). `docker run --rm bulu:local ls -a /app` shows no `.env`. The bundle contains `pk_test_LOCALPROBE` and no `sk_`. Then stop and remove the container | T1, T2 | — | none | AC-1, AC-2, AC-4, AC-5 (local) | command output in the report | plinth-no-java |
| U1 | G2 | Paste your **publishable** key into `fly.toml` (replace the placeholder) | G1 | — | `fly.toml` | AC-5, AC-7 | `grep pk_test_ fly.toml` | user (manual) |
| U2 | G2 | `fly launch --no-deploy --copy-config --name bulu-demo --region iad --no-db --ha=false`, then `git diff fly.toml` and revert anything launch changed that isn't intended | U1 | — | `fly.toml` | AC-6, AC-7 | `fly status` shows app `bulu-demo` | user (manual) |
| U3 | G2 | PowerShell: `Select-String -Path .env -Pattern '^STRIPE_SECRET_KEY=' \| ForEach-Object Line \| fly secrets import --stage` | U2 | — | none | AC-5 | `fly secrets list` shows `STRIPE_SECRET_KEY` (digest only) | user (manual) |
| U4 | G2 | `fly deploy --ha=false` | U3 | — | none | AC-1, AC-6 | deploy finishes with the health check passing | user (manual) |
| T6 | G3 | Live verification against `https://bulu-demo.fly.dev` (curl is read-only, fly commands are read-only): AC-1 page and "API: ok" (browser or `claude-in-chrome`); AC-2 `/api/health` and `fly checks list`; AC-3 `curl -sI http://…` returns 301/308 to https; AC-4 `/checkout` → 200 html, `/api/nope` → 404; AC-5 fetch the live JS asset and grep for `sk_` (absent; the `pk_test_` presence check is deferred to BULU-4, see spec), `fly ssh console -C "ls -a /app"` shows no `.env`, `git grep -n "sk_test_\|sk_live_"` finds nothing; AC-6 `fly machine list` shows 1 started Machine in iad | U4 | — | none | AC-1–AC-6 | evidence table written to `progress.md` | plinth-no-java |
| T7 | G3 | AC-7: from a clean checkout (after you commit), run `fly deploy` with **no flags**, then re-run the AC-1 check | T6, user commit | — | none | AC-7 | deploy succeeds and the page still shows "API: ok" | user (manual) |

AC coverage: AC-1 (T1, T5, U4, T6) · AC-2 (T1, T3, T5, T6) · AC-3 (T3, T6) · AC-4 (T1, T5, T6) · AC-5 (T1, T2, T5, U1, U3, T6) ·
AC-6 (T3, U2, U4, T6) · AC-7 (T1, T3, T4, U1, U2, T7). **No AC is uncovered.**

## File checklist
- New: `Dockerfile`, `.dockerignore`, `fly.toml`
- Modified: `README.md` (deploy section, env vars listed inline), `.dockerignore`/`.gitignore` (dropped the `!.env.example` exception)
- Story docs: `docs/stories/BULU-1/progress.md` (evidence)
- **Not** modified: `src/**`, `package.json`, `vite.config.ts`, tsconfigs

## Verification
- **G1:** `npm run typecheck` and `npm run build` still pass (unchanged code). The T5 local container checks all pass.
- **G2:** `fly status` / `fly deploy` output, with the health check passing.
- **G3:** the T6 evidence table covers AC-1 to AC-6, and T7 covers AC-7.
- **Final:** `/story-check BULU-1`, then `/story-pr BULU-1`.

## Notes / risks / future slices
- **Cost:** one always-on `shared-cpu-1x`/256MB Machine (D-14). Scale to zero after the review with `min_machines_running = 0`.
- **CI auto-deploy** (a GitHub Action on push to `main`) is out of scope. It's a "with more time" item.
- **BULU-4** may need Apple Pay domain registration for `bulu-demo.fly.dev` with embedded Checkout. Check it then.
- **`/implement-spec`:** run it with group **G1** only. G2 is manual (yours). Run G3 with `/implement-spec … G3` after U4, or ask the main session to do it.
