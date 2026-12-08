# BULU-4: Embedded Checkout — Implementation Plan
Status: Approved (2026-12-07)
Execution tracking: this plan (no OpenSpec)

## Source & derivation
- `ticket.md`: the roadmap entry. `spec.md` (Approved 2026-12-07) is the authority for behavior, AC-1…AC-11.
- No `design.md`. The real decisions were made in the spec and recorded:
  - D-24: branding in code;
  - D-25: the server decides the Price, the body fields, the session params and the error codes.
  The new dependencies are already named in `docs/architecture.md`. Background: D-6, D-7, D-9, D-10, D-16, D-18, D-19, D-22.
- **Stripe facts** (`progress.md` 2026-12-07 for the spec-time ones):
  - **SDK `stripe@23.2.0`** (pinned `2026-11-18.endive`):
    - `ui_mode: 'embedded_page'`, `return_url`, `redirect_on_completion` (default `always`);
    - `branding_settings`, with `font_family: 'inter'` and `border_style: 'pill'`;
    - `adaptive_pricing.enabled`;
    - `expires_at` (default 24 h).
  - **Docs:** the server returns `client_secret`; `EmbeddedCheckoutProvider` + `EmbeddedCheckout` (`@stripe/react-stripe-js@8.0.0`;
    options `clientSecret` | `fetchClientSecret`, `onComplete`; `EmbeddedCheckout` props `id`, `className` only).
  - **U1 resolved** (docs.stripe.com/apple-pay?platform=web, /google-pay, /payments/payment-methods/pmd-registration, read 2026-12-07):
    - "For Elements or embedded Checkout, you need to register your domain for Apple Pay to work". Google Pay also needs every domain registered.
    - Registering in live mode also covers sandboxes, or you can register in a sandbox. Subdomains are registered individually.
    - Embedded Checkout's Apple Pay needs Safari/iOS 17+.
    - "You can't save Stripe test cards … to Apple Pay wallets". So wallets are verified as **offered**, not paid with.
    - `localhost` can't show wallets.
- **Open questions:** U2 (PayPal and Cash App Pay availability in this account), found in U1-task below.

## Requirements summary
- AC-1 session shape (subscription, `embedded_page`, catalog Price ×1, `return_url`, USD, D-24 branding) · AC-2 tampering (400 `invalid_plan`,
  extras ignored, 400 `invalid_json`) · AC-3 503 `checkout_unavailable`.
- AC-4 form beside the summary, branded, no jump · AC-5 4242 → redirect to `/return`, active Subscription, paid invoice ·
  AC-6 payment methods from the Dashboard · AC-7 decline stays on the form · AC-8 panel failure + Try again, no session for bad links ·
  AC-9 change plan → fresh session.
- AC-10 `pk_test_` in the bundle, no secret keys, missing key → panel message · AC-11 live.

## Approach

**New dependencies (runtime):**
- `@stripe/stripe-js@^10.5.0`: loads Stripe.js from js.stripe.com. The Embedded Checkout iframe can't be created without it.
- `@stripe/react-stripe-js@^8.0.0`: `EmbeddedCheckoutProvider`/`EmbeddedCheckout`, Stripe's documented React integration (peer: stripe-js `>=10.3 <11`, react `<20`).

No test dependencies: no supertest, no jsdom. Route behavior is tested as pure functions plus a curl smoke test.

**Server:**

| File | Change |
|---|---|
| `src/server/catalog.ts` | `CatalogPrice` gains `id`. **The cache holds the response and a lookup-key → Price-id map** built from the same validated Prices: `toCatalog(prices) → { plans: PlansResponse, priceIds: Record<string,string> }`, all six or `CatalogIncompleteError` (D-19 unchanged). `createCatalog` returns `{ get(): Promise<PlansResponse>, priceId(plan, interval): Promise<string> }`; both share the cache, the in-flight fetch, the TTL and the stale fallback. Ids never leave the server |
| `src/server/checkout.ts` (new) | Pure `parseCheckoutRequest(body: unknown) → { planId, interval } \| null`: reads only those two keys and uses `isPlanId`/`isInterval`. Pure `checkoutSessionParams({ priceId, origin }) → Stripe.Checkout.SessionCreateParams`: `mode: 'subscription'`, `ui_mode: 'embedded_page'`, `line_items: [{ price, quantity: 1 }]`, `return_url: \`${origin}/return?session_id={CHECKOUT_SESSION_ID}\``, `adaptive_pricing: { enabled: false }`, `branding_settings: { background_color: '#0E0B1F', button_color: '#FF6B5A', border_style: 'pill', font_family: 'inter' }` (D-24 as one exported constant, so the fallback is a one-line change). No `payment_method_types` (D-7), no `customer` |
| `src/server/index.ts` | `app.set('trust proxy', 1)`: fly's proxy sets `X-Forwarded-Proto`, so `req.protocol` is `https` on fly (A7). `POST /api/checkout-sessions`: parse → 400 `invalid_plan`; `catalog.priceId` → `getStripe().checkout.sessions.create(checkoutSessionParams({ priceId, origin: \`${req.protocol}://${req.get('host')}\` }))` → 200 `{ clientSecret }`. Any catalog or Stripe error → log `logSafeReason` → 503 `checkout_unavailable`. The error handler maps `entity.parse.failed` (malformed JSON from `express.json()`) to 400 `invalid_json` before the generic 500. The handler moves so it's registered for `/api` ahead of the SPA fallback |
| `src/shared/plans.ts` | Add `CheckoutSessionResponse = { clientSecret: string }` (the only response shape) |

- The origin comes from the request (architecture). In dev, Vite's proxy keeps the `Host` (`localhost:5173`). A spoofed `Host` only changes the
  requester's own redirect. **Accepted** (noted in risks).
- The client secret is never logged.

**Client:**

| File | Change |
|---|---|
| `src/client/vite-env.d.ts` (new) | `ImportMetaEnv { readonly VITE_STRIPE_PUBLISHABLE_KEY?: string }` |
| `src/client/stripe.ts` (new) | `getStripe()`: one memoized `loadStripe(key)` promise, or `null` when the key is missing (AC-10). Reading the env var here is what makes Vite inline the key into the bundle |
| `src/client/api.ts` | `createCheckoutSession(planId, interval): Promise<string>` → POST JSON → `clientSecret`. Throws on non-2xx or network error |
| `src/client/components/PaymentPanel.tsx` (new) | Props `planId`, `interval`. Its own client-secret state machine: `loading` → `ready(clientSecret)` \| `error`. A module-level dedupe map keyed `plan:interval:attempt` keeps React StrictMode's double effect from creating two sessions. Try again bumps `attempt`. **Fetches the secret itself and passes `options={{ clientSecret }}`** (not `fetchClientSecret`), so a failed POST shows our own message instead of an empty iframe. `ready` renders `<EmbeddedCheckoutProvider key={clientSecret} stripe={getStripe()} options={{ clientSecret }}><EmbeddedCheckout className="payment-panel__form" /></EmbeddedCheckoutProvider>`. `error`, or no publishable key → "Payment is temporarily unavailable." + **Try again** (reusing the BULU-3 `ErrorState` pattern with its own message). `loading` → a placeholder that fills the panel's reserved min-height. A new plan or interval in the URL changes the key, so a fresh session is created (AC-9) |
| `src/client/pages/CheckoutPage.tsx` | The placeholder `<p>` is replaced by `<PaymentPanel planId interval />`, rendered only past the existing `isPlanId`/`isInterval` guard (AC-8: bad links never post). The summary stays as it is. The panel mounts at once, in parallel with `/api/plans` |
| `src/client/components/ErrorState.tsx` | Accepts an optional `message`. Default unchanged |
| `src/client/styles/app.css` | `.checkout__payment`: drop the dashed placeholder look. Keep the reserved min-height so the iframe's arrival doesn't jump (AC-4). Add the placeholder and error styles inside the panel |

- Stripe draws its own loader inside the iframe, and `EmbeddedCheckout` exposes no ready event. So "until the form is ready" (AC-4) means: our
  placeholder until the client secret arrives, then Stripe's loader in the same reserved box.

**Tests (vitest, node):**
- `src/server/checkout.test.ts`:
  - `parseCheckoutRequest`: accepts the 6 valid combinations; rejects unknown plan, wrong case, number, missing, null body, array;
    drops `priceId`/`amount`/`quantity`.
  - `checkoutSessionParams`: exact mode/ui_mode/line item/return_url/adaptive_pricing/branding; no `payment_method_types`, `customer`,
    `success_url` or `cancel_url`.
- `src/server/catalog.test.ts` (extend):
  - `priceId` returns the id for each plan/interval;
  - shares one fetch with `get()`;
  - throws `CatalogUnavailableError` when nothing is cached;
  - uses the stale map on a failed refresh;
  - **`/api/plans` output still contains no `price_`/`prod_` ids.**

**Risks:**
- **A4: dark form legibility.** Checked visually in G3. The fallback is to remove `background_color` from the D-24 constant (one line).
- **Wallets can't be paid with in test** (Apple Pay rejects test cards; Google Pay needs a real saved card). AC-6 is verified by which methods are
  offered (the session's `payment_method_types` + a screenshot), not by a wallet payment.
- **Sessions in dev:** each `/checkout` view creates a Checkout Session (expires 24 h, no charge). Acceptable in test mode; the dedupe map
  prevents StrictMode duplicates.
- **`Host`-based `return_url`:** acceptable. The redirect is the requester's own, and it's verified live (AC-11).
- **Bundle size:** `@stripe/stripe-js` is a small loader (Stripe.js itself loads from js.stripe.com at runtime).

## Execution instructions
- Workspace: `C:\Users\ajbir\PersonalProjects\stripe`, branch `feature/BULU-4-embedded-checkout`. It must be clean before `/implement-spec`.
- Stack: Vite + React + TS (`src/client`), Express + TS (`src/server`), shared (`src/shared`). npm only.
- Implementation agent: `plinth-no-java`. Never commit. Stripe **test mode only**. Never read, print or log `.env`, keys or client secrets.
- The agent may create test-mode Checkout Sessions locally for the smoke test (no charge). It does **not** complete payments; payment runs
  in G3 in the browser with test cards.
- Verify with: `npm run typecheck` · `npm test` · `npm run build` · curl smoke · G3 browser flow with `4242 4242 4242 4242` and `4000 0000 0000 0002`.

## Task list
| ID | Group | Task | Depends on | Parallel | Owned files | Acceptance (AC-n) | Verify | Agent |
|----|-------|------|------------|----------|-------------|-------------------|--------|-------|
| U1 | G0 | **Dashboard, test mode** (exact steps below): enable payment methods; register the payment method domain `bulu-demo.fly.dev`; note anything unavailable (U2) | — | with G1 | none | AC-6, AC-11 | the user reports what's enabled | user (manual) |
| T1 | G1 | Add `@stripe/stripe-js@^10.5.0` and `@stripe/react-stripe-js@^8.0.0`; confirm the exports in the installed types | — | — | `package.json`, `package-lock.json` | AC-4 (enables) | `npm ls` | plinth-no-java |
| T2 | G1 | `checkout.ts`: `parseCheckoutRequest`, `checkoutSessionParams`, the D-24 branding constant + tests written first | — | with T1 | `src/server/checkout.ts`, `src/server/checkout.test.ts`, `src/shared/plans.ts` | AC-1, AC-2 | `npm test` | plinth-no-java |
| T3 | G1 | Catalog: `id` on prices, cached Price-id map, `priceId(plan, interval)` + tests | — | with T1 | `src/server/catalog.ts`, `src/server/catalog.test.ts` | AC-1, AC-2, AC-3 | `npm test` | plinth-no-java |
| T4 | G1 | Route: `trust proxy`, `POST /api/checkout-sessions` (200/400/503), `invalid_json` mapping; remains thin | T2, T3 | — | `src/server/index.ts` | AC-1, AC-2, AC-3 | curl smoke (below) | plinth-no-java |
| T5 | G1 | Client: `vite-env.d.ts`, `stripe.ts`, `createCheckoutSession`, `PaymentPanel`, `ErrorState` message prop, `CheckoutPage` wiring, panel CSS | T1, T4 | — | `src/client/{vite-env.d.ts,stripe.ts,api.ts}`, `src/client/components/{PaymentPanel,ErrorState}.tsx`, `src/client/pages/CheckoutPage.tsx`, `src/client/styles/app.css` | AC-4, AC-8, AC-9, AC-10 | typecheck, build; bundle grep | plinth-no-java |
| U2 | G2 | Review locally (`npm run dev`), commit G1, `fly deploy` | G1, U1 | — | none | AC-11 | deploy succeeds | user (manual) |
| T6 | G3 | Verification, main session (Claude in Chrome + read-only Stripe calls), local then live (details below) | U2 | — | screenshots, `progress.md` | AC-1–AC-11 | evidence table | main session |

**U1: exact Dashboard steps (test mode on).**
1. **Settings → Payments → Payment methods** (https://dashboard.stripe.com/test/settings/payment_methods). Turn on **Cards** (on by default), **Link**, **Apple Pay**, **Google Pay**, **PayPal** and **Cash App Pay**. Leave delayed methods such as ACH off (D-7). Note any method that is unavailable or asks for onboarding (U2).
2. **Payment method domains** (https://dashboard.stripe.com/settings/payment_method_domains). Click **Add a new domain**, enter `bulu-demo.fly.dev`, then **Save and continue**. Registering in live mode also covers sandboxes, and registering in test mode is fine for the demo.
3. Tell me which methods are on and whether the domain shows as registered.

**T4 smoke** (agent, local, after `npm run dev`):
- `POST /api/checkout-sessions` with `{"planId":"standard","interval":"annual"}` → 200, and the body has exactly one key, `clientSecret`.
- `{"planId":"gold","interval":"annual"}`, `{"planId":"standard","interval":"weekly"}` and `{}` → 400 `invalid_plan`.
- `{"planId":"standard","interval":"annual","priceId":"price_x","quantity":9}` → 200. Then a read-only `checkout.sessions.retrieve`, keyed by the
  id embedded in the secret prefix, or `sessions.list({limit:1})`, with `expand: ['line_items']`, shows the line item is `bulu_standard_annual` × 1.
- `{bad` → 400 `invalid_json`.
- `STRIPE_SECRET_KEY=sk_test_invalid` server → valid POST → 503 `checkout_unavailable`.

**T6 (G3), what the main session checks:**
- **(a) AC-1:** read-only retrieve of a live session: mode, ui_mode, line item, `return_url`, currency `usd`, branding, and `payment_method_types` (AC-6).
- **(b) AC-2/3:** the curl cases above, against the live URL (no Stripe-side effect except a 200 session).
- **(c) AC-4:** screenshots at 1280 and 375 px, dark form legibility (A4); placeholder → form with no jump.
- **(d) AC-5:** pay with 4242 → redirected to `/return?session_id=cs_…` (the 404 until BULU-5, as agreed). Read-only check: active Subscription
  on `bulu_standard_annual`, paid invoice $149.99.
- **(e) AC-7:** 4000 0000 0000 0002 → inline decline, no redirect, then pay succeeds with 4242.
- **(f) AC-8:** POST forced to fail in an iframe → panel message → Try again mounts the form. A bad link sends no POST (network log).
- **(g) AC-9:** Change plan → Premium monthly → a new form at $19.99.
- **(h) AC-10:** `curl` the live JS bundle: contains `pk_test_`, no `sk_`/`rk_`.
- **(i) AC-11:** all of the above on https://bulu-demo.fly.dev; `return_url` starts `https://bulu-demo.fly.dev/return`.

AC coverage:
- AC-1 (T2, T3, T4, T6a)
- AC-2 (T2, T4, T6b)
- AC-3 (T3, T4, T6b)
- AC-4 (T1, T5, T6c)
- AC-5 (T5, T6d)
- AC-6 (U1, T6a, T6c)
- AC-7 (T6e)
- AC-8 (T5, T6f)
- AC-9 (T5, T6g)
- AC-10 (T5, T6h)
- AC-11 (U1, U2, T6i)

**No AC is uncovered.** AC-5 and AC-7 are Stripe's own form behavior, so they're verified (not built) in G3.

**Simple-rules pass (053):**
- **Cut:** `onComplete` handling (`redirect_on_completion: always` already redirects); a Stripe.js preload; supertest/jsdom; an `/api/checkout-sessions`
  rate limit; Dashboard Branding.
- **Kept:** the dedupe map. It's small, and without it React StrictMode doubles the Stripe-side session count in dev.

## File checklist
- **New:**
  - `src/server/checkout.ts`, `src/server/checkout.test.ts`;
  - `src/client/vite-env.d.ts`, `src/client/stripe.ts`, `src/client/components/PaymentPanel.tsx`;
  - G3 screenshots in `docs/stories/BULU-4/screenshots/`.
- **Modified:**
  - `src/server/catalog.ts`, `src/server/catalog.test.ts`, `src/server/index.ts`;
  - `src/shared/plans.ts`;
  - `src/client/api.ts`, `src/client/components/ErrorState.tsx`, `src/client/pages/CheckoutPage.tsx`, `src/client/styles/app.css`;
  - `package.json`, `package-lock.json`.
- **Not modified:** `scripts/**`, Dockerfile, `fly.toml` (the key is already a build arg), `vite.config.ts`.

## Verification
- **G1:** `npm run typecheck`, `npm test` (existing 52 + new), `npm run build`; T4 curl smoke; the built bundle contains `pk_test_` and no `sk_`/`rk_`.
- **G2:** the user's review, U1 report, deploy.
- **G3:** the T6 evidence table + screenshots. Then `/code-review`, `/story-check BULU-4`, `/story-pr BULU-4`. **Then BULU-5 straight away**, before the
  live URL is shared.

## Notes / risks / future slices
- **BULU-5** reads the session (`GET /api/checkout-sessions/:id`) and owns `/return`. Until then a completed payment lands on the 404 (agreed sequencing).
- **BULU-6** opens the Portal for the session's `customer`.
- **With more time:**
  - webhook provisioning (`checkout.session.completed`);
  - Customer de-duplication by email or an account;
  - a per-IP rate limit on session creation;
  - Playwright e2e of the 4242 flow.
