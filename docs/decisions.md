# Decision log

Short records of judgment calls: what we chose, what we didn't, and why. The brief says decisions are
what's evaluated, so this log feeds the submission note. Add an entry whenever a choice could
reasonably have gone the other way. Bigger decisions can get a full ADR in `docs/adr/`.

Format: `D-n · date · status` → Decision / Alternatives / Why.

---

## D-1 · 2026-12-06 · Accepted: React SPA + a minimal Express server, not frontend-only

- **Decision:** Vite + React for the UI; a small Express server with only the routes that need the
  Stripe secret key (create Checkout Session, read session status, webhook). In production, Express
  also serves the built client, so it's one process and one fly.io app.
- **Alternatives:** frontend-only (rejected: the brief requires the Checkout Sessions API, and
  sessions must be created server-side with the secret key; client-only Checkout is gone). Next.js
  (rejected: adds SSR/framework surface the demo doesn't need). Serverless functions (poor fit with fly.io).
- **Why:** this is the smallest architecture that satisfies the brief securely.

## D-2 · 2026-12-06 · Accepted: TypeScript end to end

- **Why:** typed Stripe SDK objects, and the plan catalog's shape can be shared by client and server (`src/shared/`).

## D-3 · 2026-12-06 · Accepted: Commit the story workflow artifacts

- **Decision:** specs, plans and progress logs for each story live in `docs/stories/` and are committed.
- **Why:** they're direct evidence for the note's "how you used AI" section: spec → plan → agent implementation → check.

## D-4 · 2026-12-06 · Accepted: Host on fly.io

- **Why:** familiar platform. A single Docker image runs the Express server. Secrets are set with `fly secrets set`.

## D-5 · 2026-12-06 · Open: Persistence (SQL database for users and subscriptions)

- **Question:** add a small SQL database (signed-in user, their plan, an admin view of all users), or
  rely on Stripe as the system of record (Customer, Subscription, and the Dashboard for admin)?
- **Status:** TBD. Decide during roadmap planning, weighing the 3–5 hour budget against what it demonstrates.

## Open for the roadmap

- Checkout UI: hosted vs **embedded** Checkout vs Elements.
- The three plans: names, prices, monthly/annual discount, trial?
- Payment methods: which ones, and dynamic (Dashboard-managed) vs listed explicitly.
- Webhooks: which events, and what we do with them without a database.
- Post-subscribe: Customer Portal for managing or cancelling?
- Price source: Stripe Prices via `lookup_key` vs hardcoded IDs.
