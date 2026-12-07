# Bulu: Stripe subscriptions demo

Take-home for a **Stripe Demo Engineer** application. Bulu is a fictional streaming service; the demo
shows a customer picking one of three plans (monthly or annual), subscribing through Stripe
**Checkout Sessions**, and landing on a success page. Read `docs/brief.md` for the requirements and
`docs/decisions.md` before proposing anything architectural.

## What matters (read this before adding anything)

- **Judgment over volume.** Reviewers judge decisions, execution and polish, and they expect AI use.
  An abundance of features reads as AI sprawl. Build the requirement path exceptionally well;
  everything else must earn its place. When unsure, propose it under "with more time" instead.
- **Budget: 3–5 hours of the user's time in total.** Prefer the smallest change that's demo-quality.
- **Bulu is fictional.** Hulu is a reference for the *experience* only. Don't use Hulu's name, logo,
  colors, copy or layout.
- Record every non-obvious choice in `docs/decisions.md` (D-n). The submission note is written from it.

## Stack and layout

| Path | What |
|---|---|
| `src/client/` | React 19 + Vite + TypeScript. The UI. Only the **publishable** key (`VITE_STRIPE_PUBLISHABLE_KEY`). |
| `src/server/` | Express 5 + TypeScript. Exists only for calls that need `STRIPE_SECRET_KEY`. Keep it thin. Serves `dist/client` in production. |
| `src/shared/` | Types and config used by both sides (plan ids, lookup keys, display order: no copy, no amounts; D-16). |
| `scripts/` | Local-only CLI scripts (e.g. `npm run seed`). May read `STRIPE_SECRET_KEY`; refuse `sk_live_`. |
| `docs/` | Brief, decisions, roadmap, stories (committed). |

- Node ≥ 22.9, npm. Dev: `npm run dev` (Vite :5173 proxies `/api` → Express :4242).
- Checks: `npm run typecheck`, `npm run build`. Use whatever `test`/`lint` scripts exist once added.
- Env: `.env` (gitignored; there is intentionally no `.env.example`. The variables are listed in the README). Stripe **test mode only** (`sk_test_`/`pk_test_`).
  Never print, log or commit secrets.
- Deploy: fly.io, one app, Express serves both the API and the static client.

## Stripe ground rules

- Always use the **Checkout Sessions API** (`mode: 'subscription'`). It's a hard requirement.
- Check Stripe behaviour against current docs, not memory. Use the `stripe:stripe-docs` skill (fall back to a web
  fetch of docs.stripe.com), and `stripe:stripe-best-practices` when planning or reviewing Stripe code. The API
  and SDK change often; note the API version you relied on.
- Never trust the client for price or amount. The server maps a plan/interval choice to a Stripe Price.
- The success page must reflect the **real** session state (read from Stripe server-side), not just a redirect.

## Conventions

- **Never commit** (global rule, enforced by hook). Leave changes uncommitted and say what's ready to stage.
- Branches: `feature/BULU-<n>-short-desc` cut from `Develop`, merged back to `Develop`; `Develop` → `main` for releases (D-15). Commit messages (the user writes them): `BULU-<n>: <summary>`.
- GitHub (`gh` is installed). PRs are optional for a solo take-home; `/story-pr` still produces the text.
- Small, readable code over abstractions. No new dependency without a one-line reason in the plan.

## Story workflow (ported from S3ALE)

Story artifacts live in `docs/stories/BULU-<n>/` and **are committed** (D-3). Stories come from `docs/roadmap.md`.

```text
/story-start <story text>  spec.md with lenses + acceptance criteria (AC-n), branch on confirm
/story-plan BULU-<n>        design.md (if real decisions) + slices + BULU-<n>.plan.md
/implement-spec docs/stories/BULU-<n>/BULU-<n>.plan.md   plinth-tech-lead → plinth-no-java
/story-check BULU-<n>       typecheck/build/tests, secrets scan, AC evidence, UI check
/story-pr BULU-<n>          commit message(s) + PR text
```

## Toolkit routing (Plinth is installed globally and is Java-oriented)

- **Implementation agent: `plinth-no-java`, always.** Never route to the Java/Spring/Quarkus/Micronaut coders.
- `plinth-tech-lead` orchestrates `/implement-spec`. It stops on a dirty working tree, so the user
  commits between groups. `plinth-architect` writes `design.md`. `plinth-business-analyst` can draft specs.
- Skills that apply: `014-agile-user-story`, `021`–`025` (the five lenses), `052-design-hamburger-method`,
  `053-design-simple-rules`, `058-design-bdd`, `059-design-atdd`, `041-planning-plan-mode`, `033-architecture-diagrams`
  (Mermaid). Ignore their Java/Maven-specific steps.
- Not applicable: all `1xx`/`5xx`/`7xx` Java skills, Maven/Gradle steps, OpenSpec (`/create-spec`, `/close-spec`),
  tracker commands (`/explore-problem`, `/update-issue`, `/create-acceptance-criteria`), `/s3ale-build-doctor`.
- Built-ins: `/code-review` before a story is done, `/simplify` after it works, `run` or `claude-in-chrome` to
  see the UI actually working (craft is judged visually).
