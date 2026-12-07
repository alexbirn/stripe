import Stripe from 'stripe';

/** Thrown when a route needs Stripe but STRIPE_SECRET_KEY is not set. */
export class StripeConfigError extends Error {
  override name = 'StripeConfigError';

  constructor() {
    super('STRIPE_SECRET_KEY is not set');
  }
}

/**
 * A client pinned to the API version this code was written and tested against.
 * A short timeout (the SDK default is 80s) means a Stripe outage turns into a fast stale-cache or 503 response, not a hang.
 */
export function createStripeClient(apiKey: string): Stripe {
  return new Stripe(apiKey, {
    apiVersion: '2026-11-18.endive',
    appInfo: { name: 'bulu-demo' },
    timeout: 10_000,
    maxNetworkRetries: 1,
  });
}

let client: Stripe | undefined;

/** The server's shared client, created on first use so routes that don't need Stripe work without a key. */
export function getStripe(): Stripe {
  if (!client) {
    const apiKey = process.env.STRIPE_SECRET_KEY;
    if (!apiKey) throw new StripeConfigError();
    client = createStripeClient(apiKey);
  }
  return client;
}
