import type {
  CheckoutSessionResponse,
  Interval,
  PlanId,
  PlansResponse,
  PortalSessionResponse,
  SessionSummary,
} from '../shared/plans';

/** A non-2xx `/api` response. The status tells "no such thing" (4xx) from "try again" (5xx). */
export class ApiResponseError extends Error {
  override name = 'ApiResponseError';
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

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

/** `GET /api/checkout-sessions/:id`: the session as Stripe sees it now (D-27). Throws `ApiResponseError` on a non-2xx response. */
export async function fetchSessionSummary(sessionId: string): Promise<SessionSummary> {
  const res = await fetch(`/api/checkout-sessions/${encodeURIComponent(sessionId)}`);
  if (!res.ok) throw new ApiResponseError(res.status, `GET /api/checkout-sessions/:id failed with ${res.status}`);
  return (await res.json()) as SessionSummary;
}

/** `POST /api/portal-sessions`: the Customer Portal URL for this checkout's customer (D-11). Sends only the session id. */
export async function createPortalSession(sessionId: string): Promise<string> {
  const res = await fetch('/api/portal-sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId }),
  });
  if (!res.ok) throw new ApiResponseError(res.status, `POST /api/portal-sessions failed with ${res.status}`);
  return ((await res.json()) as PortalSessionResponse).url;
}
