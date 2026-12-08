// POST /api/portal-sessions, as pure functions plus a cached configuration lookup: who may open the portal, for which
// customer, and where it returns (D-11, D-29). The route does the Stripe calls.
import type Stripe from 'stripe';
import { isSessionId } from './session-summary.js';
import { getStripe } from './stripe.js';

/** The session id from an untrusted body, or null. Any other field (a customer id, a return URL) is ignored (D-11). */
export function parsePortalRequest(body: unknown): string | null {
  if (typeof body !== 'object' || body === null) return null;
  const { sessionId } = body as Record<string, unknown>;
  return isSessionId(sessionId) ? sessionId : null;
}

/** The customer whose portal a session may open: only a complete, paid subscription checkout has one (D-27). */
export function portalEligibility(session: Stripe.Checkout.Session): { customer: string } | { error: 'not_subscribed' } {
  const paid = session.payment_status === 'paid' || session.payment_status === 'no_payment_required';
  if (session.status !== 'complete' || !paid || typeof session.customer !== 'string') return { error: 'not_subscribed' };
  return { customer: session.customer };
}

/** Back to the same success page, which then shows the subscription as it is now (D-31). The id has passed `isSessionId`. */
export function portalReturnUrl(origin: string, sessionId: string): string {
  return `${origin}/return?session_id=${sessionId}`;
}

/** No active portal configuration is tagged `app: bulu`: `npm run seed` hasn't run on this account. */
export class PortalNotConfiguredError extends Error {
  override name = 'PortalNotConfiguredError';

  constructor() {
    super('No active Bulu portal configuration');
  }
}

/** The configuration fields the lookup reads. A `Stripe.BillingPortal.Configuration` satisfies this. */
interface PortalConfiguration {
  id: string;
  metadata: Record<string, string> | null;
}

/**
 * The id of the seed's configuration (D-29), asked of Stripe once and then reused: the seed keeps the same one.
 * A failure, including "not configured yet", is not cached, so the next request asks again.
 */
export function createPortalConfigurationFinder(listConfigurations: () => Promise<readonly PortalConfiguration[]>) {
  let found: Promise<string> | undefined;

  async function lookup(): Promise<string> {
    const configuration = (await listConfigurations()).find((candidate) => candidate.metadata?.app === 'bulu');
    if (!configuration) throw new PortalNotConfiguredError();
    return configuration.id;
  }

  return function findPortalConfiguration(): Promise<string> {
    found ??= lookup().catch((error: unknown) => {
      found = undefined;
      throw error;
    });
    return found;
  };
}

/** The account's active portal configurations, in one call. */
export async function fetchPortalConfigurations(): Promise<readonly PortalConfiguration[]> {
  const { data } = await getStripe().billingPortal.configurations.list({ active: true, limit: 100 });
  return data;
}
