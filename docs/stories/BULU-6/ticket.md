# BULU-6: ticket

## Story text (verbatim, as given to /story-start)

```text
BULU-6
```

## Roadmap entry (`docs/roadmap.md`, M3)

## BULU-6 · Manage subscription (Customer Portal) · 20m

As a subscriber, I want to switch plans, update my card or cancel, so that I stay in control without contacting support.

- `POST /api/portal-sessions {sessionId}` → portal URL; "Manage subscription" on the success page.
- Dashboard (manual): Portal config in test mode — update payment method, cancel, switch between the 6 prices; return URL.
- Done when: from the success page you can switch Standard monthly → Premium annual, and see it in the Dashboard.
