// Plan identity only: ids, lookup keys and display order. Copy and amounts live in Stripe (D-16).

/** Display order on the pricing page. */
export const PLAN_IDS = ['basic', 'standard', 'premium'] as const;
export type PlanId = (typeof PLAN_IDS)[number];

export const INTERVALS = ['monthly', 'annual'] as const;
export type Interval = (typeof INTERVALS)[number];

/** True if `value` is one of our plan ids. Used to read untrusted input such as a URL or a request body. */
export function isPlanId(value: unknown): value is PlanId {
  return (PLAN_IDS as readonly unknown[]).includes(value);
}

/** True if `value` is `'monthly'` or `'annual'`. */
export function isInterval(value: unknown): value is Interval {
  return (INTERVALS as readonly unknown[]).includes(value);
}

/** The Stripe `recurring.interval` behind each billing option. */
export const STRIPE_INTERVAL = { monthly: 'month', annual: 'year' } as const satisfies Record<Interval, string>;

export const CURRENCY = 'usd';

export const RECOMMENDED_PLAN: PlanId = 'standard';

/** The Stripe Price lookup key for a plan and interval, e.g. `bulu_basic_monthly`. */
export function lookupKey(plan: PlanId, interval: Interval): string {
  return `bulu_${plan}_${interval}`;
}

/** The plan and interval behind one of our lookup keys (the inverse of `lookupKey`), or `null` for any other value. */
export function parseLookupKey(key: unknown): { planId: PlanId; interval: Interval } | null {
  const [prefix, planId, interval, ...rest] = typeof key === 'string' ? key.split('_') : [];
  if (prefix !== 'bulu' || !isPlanId(planId) || !isInterval(interval) || rest.length > 0) return null;
  return { planId, interval };
}

/** The custom Stripe Product id for a plan, e.g. `bulu_basic`. Both of a plan's Prices must belong to it (D-19). */
export function productId(plan: PlanId): string {
  return `bulu_${plan}`;
}

/** The plan behind one of our Product ids (the inverse of `productId`), or `null` for any other value. */
export function planFromProductId(id: unknown): PlanId | null {
  return PLAN_IDS.find((plan) => productId(plan) === id) ?? null;
}

/** The billing option behind a Stripe `recurring.interval` (the inverse of `STRIPE_INTERVAL`), or `null` for any other value. */
export function intervalFromStripe(value: unknown): Interval | null {
  return INTERVALS.find((interval) => STRIPE_INTERVAL[interval] === value) ?? null;
}

/** All six lookup keys, in display order. */
export const LOOKUP_KEYS: readonly string[] = PLAN_IDS.flatMap((plan) =>
  INTERVALS.map((interval) => lookupKey(plan, interval)),
);

/** An amount in the currency's smallest unit (cents). */
export interface Money {
  amount: number;
  currency: typeof CURRENCY;
}

export interface Plan {
  id: PlanId;
  name: string;
  description: string;
  features: string[];
  recommended: boolean;
  prices: Record<Interval, Money>;
}

/** `GET /api/plans` */
export interface PlansResponse {
  plans: Plan[];
}

/** `POST /api/checkout-sessions`: only the secret Embedded Checkout needs, nothing else (D-25). */
export interface CheckoutSessionResponse {
  clientSecret: string;
}

/** `POST /api/portal-sessions`: only the Customer Portal URL to redirect to (D-11). */
export interface PortalSessionResponse {
  url: string;
}

/**
 * `GET /api/checkout-sessions/:id`: what the return page shows, read from Stripe on every request (D-27).
 * Only `complete` means the payment went through. Its optional details are null rather than hiding a real success.
 * A complete session's plan, amount and dates are the subscription as it is now, after any portal change (D-31).
 */
export type SessionSummary =
  | {
      state: 'complete';
      planId: PlanId | null;
      planName: string | null;
      interval: Interval | null;
      amount: Money;
      email: string | null;
      /** Null when the subscription is canceling or has ended. */
      nextBillingDate: string | null;
      receiptUrl: string | null;
      subscription: 'active' | 'canceling' | 'ended';
      /** When a canceling subscription ends, else null. */
      cancelDate: string | null;
    }
  | { state: 'processing'; planName: string | null }
  | { state: 'open'; planId: PlanId; interval: Interval }
  | { state: 'expired' };

/** The body of every `/api` error response. */
export interface ApiError {
  error: { code: string; message: string };
}
