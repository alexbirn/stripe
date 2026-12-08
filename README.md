# Bulu

Bulu is a fictional streaming service that demos **Stripe Billing subscriptions with Checkout Sessions**: pick a plan,
choose monthly or annual billing, subscribe, and manage it afterwards.

**Live demo: https://bulu-demo.fly.dev**

## Try it (no setup)

1. Open https://bulu-demo.fly.dev, choose **Monthly** or **Annual**, and pick a plan.
2. Pay with `4242 4242 4242 4242`, any future expiry date, any CVC and any ZIP.
3. The success page reads the session back from Stripe, so it says "You're subscribed" only once Stripe says it's paid.
4. Select **Manage subscription**, switch plans or cancel in Stripe's Customer Portal, then return to Bulu: the page shows
   the subscription as it is now.

## Test cards

It's Stripe test mode, so nothing is charged. Use any future expiry date, any CVC and any ZIP.

| Scenario | Card number |
|---|---|
| Payment succeeds | `4242 4242 4242 4242` |
| Payment is declined | `4000 0000 0000 0002` |
| 3D Secure authentication | `4000 0025 0000 3155` |

## What's inside

- **Checkout Sessions with the embedded UI**, so the customer never leaves Bulu (D-6).
- **The server decides what is charged:** the browser sends only a plan and an interval, and the server maps them to a
  Stripe Price by lookup key (D-25).
- **A success page that checks with Stripe:** `/return` retrieves the session server-side and shows success only when it's
  `complete` and paid (D-27).
- **The Customer Portal, configured in code:** `npm run seed` creates the portal configuration (D-29), upgrades are charged
  now and downgrades wait for the period end (D-30), and `/return` shows the subscription as it is now (D-31).
- **Deliberately no database and no webhooks:** Stripe is the system of record and the Dashboard is the admin view
  (D-5, D-10).

Decision numbers (D-n) refer to [docs/decisions.md](docs/decisions.md).

## Run locally

Create a `.env` file, then run three commands:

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

`npm run seed` creates everything the demo needs in your test account: the products, the prices and the Customer
Portal configuration. It's safe to re-run: it reports each Product and Price as created, updated, replaced or unchanged,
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
- [docs/architecture.md](docs/architecture.md): how it fits together, with the main flow
- [docs/decisions.md](docs/decisions.md): the decision log (D-n)
- [docs/stories/](docs/stories/): per-story spec → plan → check records · `docs/brief.md`: the assignment
