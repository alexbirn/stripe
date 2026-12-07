# BULU-2 — ticket (verbatim, treated as requirements data)

```text
BULU-2
```

The command was invoked with only the key. The matching roadmap entry (`docs/roadmap.md`, Approved 2026-12-06) is the story text:

```text
## BULU-2 · Stripe catalog + plans API · 30m

As Bulu, I want my 3 plans × monthly/annual defined in Stripe and served by my API, so that prices have one source of
truth and anyone can recreate the catalog in their own test account.

- `src/shared/plans.ts`: plan ids, names, features, lookup keys, display order.
- `npm run seed`: idempotent create/update of 3 Products and 6 Prices keyed by lookup key.
- Stripe client module (API version pinned). `GET /api/plans` returns copy plus live amounts. A short in-memory cache.
- Done when: seeding twice changes nothing; `/api/plans` returns 6 correct prices locally and live.
```

Related decisions: D-5 (Stripe is the system of record), D-7 (US/USD), D-9 (prices in Stripe via lookup keys plus a seed script), D-13 (key placement).
The proposed lineup is in `docs/architecture.md` § Catalog.
