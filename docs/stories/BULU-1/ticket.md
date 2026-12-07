# BULU-1 — ticket (verbatim, treated as requirements data)

```text
BULU-1 · Deploy the walking skeleton to fly.io · 30m

As the demo presenter, I want the app live on a public URL from day one, so that every later story is verified where reviewers will see it.

- Multi-stage Dockerfile; `fly.toml` with `/api/health` check and auto stop/start; `.dockerignore`.
- `VITE_STRIPE_PUBLISHABLE_KEY` as a build arg; `STRIPE_SECRET_KEY` via `fly secrets`.
- Done when: the placeholder page shows "API: ok" at `https://<app>.fly.dev`.
- Manual: `fly launch --no-deploy`, `fly secrets set`, `fly deploy`.
```

Source: `docs/roadmap.md` § BULU-1 (roadmap Approved 2026-12-06). Related decisions: D-1 (one Express process serves
API + client), D-4 (fly.io), D-12 (deploy a walking skeleton first).
