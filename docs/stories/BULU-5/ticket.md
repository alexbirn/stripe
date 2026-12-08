# BULU-5: ticket

## Story text (verbatim, as given to /story-start)

```text
BULU-5
```

## Roadmap entry (`docs/roadmap.md`, M2)

## BULU-5 · Verified success page · 30m

As a new subscriber, I want clear confirmation of what I subscribed to and when I'll next be charged, so that I trust
the payment went through.

- `GET /api/checkout-sessions/:id` → `{status, plan, interval, amount, email, nextBillingDate}` from Stripe.
- `/return`: `complete` → success; `open` → back to checkout with a message; missing or invalid id → friendly error.
- Done when: the success page reflects real Stripe data live; a refresh is stable; a declined card (`4000 0000 0000 0002`)
  never shows success. **The brief's requirements are met here (M2).**
