# BULU-3: ticket

## Story text (verbatim, as given to /story-start)

```text
BULU-3
```

## Roadmap entry (`docs/roadmap.md`, M2)

## BULU-3 · Plan picker · 60m (the craft-heavy one)

As a prospective subscriber, I want to compare three plans and switch between monthly and annual billing, so that I can
see what I get and what I save before I pay.

- Landing hero plus 3 plan cards; monthly/annual toggle with "save ~17%" made concrete in dollars; a recommended plan highlighted.
- Selecting a plan goes to `/checkout?plan=…&interval=…`. Loading and API-error states. Responsive and keyboard-accessible.
- Original Bulu visual identity (not Hulu's). Design tokens in CSS variables.
- Done when: it looks demo-ready at desktop and mobile widths; amounts match Stripe exactly.
