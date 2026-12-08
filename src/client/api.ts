import type { CheckoutSessionResponse, Interval, PlanId, PlansResponse } from '../shared/plans';

/** `GET /api/plans`. Throws on a network error or a non-2xx response (e.g. 503 when Stripe is unreachable, D-18). */
export async function fetchPlans(): Promise<PlansResponse> {
  const res = await fetch('/api/plans');
  if (!res.ok) throw new Error(`GET /api/plans failed with ${res.status}`);
  return (await res.json()) as PlansResponse;
}

/** `POST /api/checkout-sessions`: the client secret for Embedded Checkout. Sends only the choice; the server picks the Price (D-25). */
export async function createCheckoutSession(planId: PlanId, interval: Interval): Promise<string> {
  const res = await fetch('/api/checkout-sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ planId, interval }),
  });
  if (!res.ok) throw new Error(`POST /api/checkout-sessions failed with ${res.status}`);
  return ((await res.json()) as CheckoutSessionResponse).clientSecret;
}
