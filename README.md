# Bulu

A fictional streaming service demoing **Stripe Billing subscriptions with Checkout Sessions**: pick a
plan, choose monthly or annual billing, subscribe, and see a confirmed success page.

> The full flow is live: pick a plan, pay in embedded Checkout (test card `4242 4242 4242 4242`), and land on a success
> page (`/return`) that reads the session back from Stripe, so it shows success only when Stripe says it's paid. The full
> write-up will be added here.

## Run locally

```bash
# .env (gitignored) needs two Stripe TEST-mode keys from https://dashboard.stripe.com/test/apikeys:
#   STRIPE_SECRET_KEY=sk_test_...            server and seed only (or an rk_test_ key with Products, Prices and Customer portal write)
#   VITE_STRIPE_PUBLISHABLE_KEY=pk_test_...  inlined into the client at build time
# Optional:
#   APP_ORIGIN=https://...                   public origin used for Checkout's return_url; defaults to the request's origin (dev)
npm install
npm run seed             # create or reconcile the 3 plans, 6 prices and the Customer Portal configuration
npm run dev              # web http://localhost:5173 · api http://localhost:4242
```

`npm run seed` is safe to re-run: it reports each Product and Price as created, updated, replaced or unchanged,
then the one Bulu portal configuration as created, updated or unchanged, and refuses to run with a live key. The portal's
colors and logo come from the Dashboard (Settings → Business → Branding). `npm test` runs the unit tests; `npm run typecheck` checks client, server and scripts.

`npm run build && npm start` runs the production build: Express serves the API and the built client.

## Deploy (fly.io)

Live at **https://bulu-demo.fly.dev**: one always-on Machine in `iad`, built from the `Dockerfile` with config in `fly.toml`.

One-time setup (PowerShell, with `flyctl` logged in):

1. Create the app. `fly launch` regenerates `fly.toml` (dropping `[build.args]`) and adds a GitHub auto-deploy workflow
   (not used here), so restore the committed config and remove the workflow afterwards:
   ```powershell
   fly launch --no-deploy --copy-config --name bulu-demo --region iad --no-db --ha=false
   git checkout -- fly.toml; Remove-Item -Recurse .github
   ```
2. In `fly.toml`, replace the `VITE_STRIPE_PUBLISHABLE_KEY` placeholder with your test **publishable** key (it is public by design),
   and set `APP_ORIGIN` to your app's URL (Checkout returns customers there).
3. Store the secret key as a fly secret, read from `.env` so it never shows on screen or in shell history.
   (Avoid piping into `fly secrets import` from PowerShell: it can prepend a BOM to the name and the import fails.)
   ```powershell
   fly secrets set --stage "STRIPE_SECRET_KEY=$((Select-String -Path .env -Pattern '^STRIPE_SECRET_KEY=').Line.Split('=',2)[1])"
   ```
4. Deploy: `fly deploy --ha=false`

After that, every deploy is a plain `fly deploy`.

## Repo guide

- `src/client`: React + Vite UI · `src/server`: Express (Stripe secret-key calls only) · `src/shared`: shared types
- `docs/brief.md`: the assignment · `docs/decisions.md`: decision log · `docs/stories/`: per-story spec → plan → check records
