# Bulu

A fictional streaming service demoing **Stripe Billing subscriptions with Checkout Sessions**: pick a
plan, choose monthly or annual billing, subscribe, and see a confirmed success page.

> Work in progress. Live URL, plan details and the full write-up will be added here.

## Run locally

```bash
cp .env.example .env     # add Stripe test-mode keys
npm install
npm run dev              # web http://localhost:5173 · api http://localhost:4242
```

`npm run build && npm start` runs the production build: Express serves the API and the built client.

## Repo guide

- `src/client`: React + Vite UI · `src/server`: Express (Stripe secret-key calls only) · `src/shared`: shared types
- `docs/brief.md`: the assignment · `docs/decisions.md`: decision log · `docs/stories/`: per-story spec → plan → check records
