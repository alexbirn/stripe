import type { PlansResponse } from '../shared/plans';

/** `GET /api/plans`. Throws on a network error or a non-2xx response (e.g. 503 when Stripe is unreachable, D-18). */
export async function fetchPlans(): Promise<PlansResponse> {
  const res = await fetch('/api/plans');
  if (!res.ok) throw new Error(`GET /api/plans failed with ${res.status}`);
  return (await res.json()) as PlansResponse;
}
