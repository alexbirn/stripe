# BULU-1: Deploy the walking skeleton to fly.io — Functional Specification

Status: Approved (2026-12-06)
Date: 2026-12-06 · Estimate: 30m · Roadmap: M1 · Decisions: D-1, D-4, D-12 (+ new D-13–D-15 below)

## Summary

Put the existing placeholder app (React page + Express `/api/health`) on a public fly.io URL, so every later story is
verified where reviewers will use it. No product behaviour changes. This story is packaging, config and deployment only.

## User story

As the **demo presenter**, I want the app **live on a public HTTPS URL from day one**, so that every later story is
verified in the environment reviewers will see, and hosting problems surface in hour one rather than hour four.

## Framing (021)

- **Problem:** the brief requires "a live URL deployed somewhere we can visit and use". Today the app runs only on localhost.
- **Current state (observed):** `npm run build && npm start` works locally. In production mode Express serves `dist/client`
  plus a client-side-routing fallback, and `/api/health` returns `{"status":"ok"}`. Port comes from `PORT` (default 4242).
  flyctl is installed and authenticated. No Dockerfile, fly.toml or fly app exists.
- **Desired state:** a reviewer opening `https://bulu-demo.fly.dev` immediately gets the app over HTTPS, and redeploying is one
  command from a clean checkout.
- **Stakeholders:** Stripe reviewers (use the URL), the candidate (deploys every story), future readers of the repo (reproduce it).
- **Success:** the ACs below pass against the live URL.

## Assumptions & unknowns (023)

| # | Item | Type | Impact if wrong | Confidence | Validation |
|---|---|---|---|---|---|
| A1 | The name `bulu-demo` is free on fly.io | Assumption | Low (URL changes) | Medium | `fly launch` reports it. Fallback: `bulu-stream-demo` |
| A2 | `fly launch --no-deploy` uses our Dockerfile and doesn't propose a DB if we pass `--no-db` | Assumption | Medium (unwanted Postgres bill) | High (docs) | Run with `--no-db`, read the plan before confirming |
| A3 | Vite inlines `VITE_STRIPE_PUBLISHABLE_KEY` only if it's present **at build time** in the Docker build stage | Assumption | High (checkout breaks later, silently) | High | AC-5 greps the built bundle |
| A4 | Node 24 base image works with tsx/Vite/TS 7 the same as locally (Node v24.19) | Assumption | Medium | High | The Docker build in AC-1 |
| U1 | Cost of 1 always-on shared-cpu-1x/256MB machine | Unknown | Low | — | `fly` pricing after launch. Scale down after the review |

Fly facts verified 2026-12-06 at docs.fly.io/reference/configuration and docs.fly.io/flyctl/launch:
- `[build.args]` reach the Docker build only, not runtime.
- `fly launch --ha` defaults to true, which means 2 machines. `--ha=false` gives 1.
- `auto_stop_machines` takes "off", "stop" or "suspend". `min_machines_running` applies in the primary region.
- `[[http_service.checks]]` expects a 2xx. A 3xx counts as a failure.
- `force_https` is a boolean.

## Context (024)

- **Systems:** the Bulu app (single Node process), fly.io (build, Machines, edge TLS, health checks, secrets), and Stripe (no calls
  in this story; only the keys are provisioned).
- **Flows:** `fly deploy` builds the Docker image with the pk build arg, runs one Machine in `iad`, the edge terminates TLS, and requests
  are proxied to `internal_port`.
- **Ownership:** the candidate owns the app, the fly account and the Stripe test account. fly.io and Stripe are external dependencies.

## Quality attributes (025), prioritized

1. **Security:** `STRIPE_SECRET_KEY` exists only as a fly secret. It is never in the repo, the image layers, the client bundle or logs.
   `.env` must not be copied into the image.
2. **Availability for reviewers:** no cold start on first visit, a health check that reflects the real server, HTTPS only.
3. **Reproducibility:** a clean checkout plus `fly deploy` works with no extra flags. Config lives in the repo, and the README says how.
4. **Lean image:** multi-stage build, runtime stage has production deps + `dist/` only (fast deploys, small attack surface).

## Acceptance criteria (058)

- **AC-1: Live app.**
  *Given* the app is deployed, *when* a visitor opens `https://bulu-demo.fly.dev/`, *then* they get HTTP 200 and the
  page shows "Bulu" and "API: ok".
- **AC-2: Health.**
  *Given* the app is deployed, *when* `GET /api/health` is requested, *then* it returns 200 `{"status":"ok"}`, *and*
  `fly checks list` shows the HTTP check passing.
- **AC-3: HTTPS only.**
  *Given* the app is deployed, *when* a visitor requests `http://bulu-demo.fly.dev/`, *then* they are redirected to HTTPS.
- **AC-4: Routing.**
  *Given* the app is deployed, *when* a non-API path such as `/checkout` is requested, *then* the SPA's `index.html` is
  returned (200). *When* an unknown `/api/*` path is requested, *then* it returns 404, not the SPA.
- **AC-5: Keys.**
  *Given* a deployed build:
  - the client JS bundle contains no `sk_` key;
  - ~~the bundle contains the `pk_test_` key~~ **deferred to BULU-4** (amended 2026-12-06). Vite inlines only variables that code
    reads, and nothing reads the key until Embedded Checkout. The G1 probe build showed the build-arg pipeline works once code reads it;
  - `fly secrets list` shows `STRIPE_SECRET_KEY`;
  - the repo contains no secret key;
  - the image contains no `.env` file.
- **AC-6: Always warm.**
  *Given* the app is deployed, *when* `fly machine list` is run, *then* exactly one Machine is shown, in `iad`, and it stays
  started while idle (`min_machines_running = 1`).
- **AC-7: Reproducible deploy.**
  *Given* a clean checkout of the branch, *when* `fly deploy` is run with no extra flags, *then* the deploy succeeds and AC-1 still holds.
  The README documents the deploy steps.

## Out of scope

- Any Stripe API call or UI work (BULU-2 onward). CI/CD auto-deploy (GitHub Actions). A custom domain.
- Apple Pay domain registration. This is revisited in BULU-4 if embedded Checkout needs it.
- Staging environments, multiple regions, scaling, monitoring beyond the fly health check.
- ~~Removing `STRIPE_WEBHOOK_SECRET` from `.env.example`~~: moot, because the user deleted `.env.example` on purpose (commit f80a4f2). The README lists the variables instead.

## Open questions

- None blocking. A1 resolves at `fly launch`.

## Decisions (to append to `docs/decisions.md` on approval)

- **D-13: The publishable key is committed in `fly.toml [build.args]`.** Publishable keys are public by design, so a plain
  `fly deploy` always produces a working build. The secret key is in `fly secrets` only. Rejected: runtime `/api/config`
  (more code for little gain), and `--build-arg` on each deploy (easy to forget, breaks silently).
- **D-14: One always-on Machine in `iad`.** Uses `--ha=false` and `min_machines_running = 1`. Reviewers never see a cold start,
  US East matches US customers (D-7), and a few dollars a month buys a better first impression. Scale down after the review.
- **D-15: Branching flow.** `feature/BULU-n-*` is cut from `Develop` and merged to `Develop`, and `Develop` is merged to `main` for
  releases. `CLAUDE.md` is updated to match.
