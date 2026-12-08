// GET /api/checkout-sessions/:id: maps a retrieved Checkout Session to the return page's summary (D-27, D-28).
// Pure, so every state is unit-tested; the route does the Stripe call.
import type Stripe from 'stripe';
import {
  CURRENCY,
  intervalFromStripe,
  parseLookupKey,
  planFromProductId,
  type Interval,
  type PlanId,
  type SessionSummary,
} from '../shared/plans.js';

const SESSION_ID = /^cs_(test|live)_[A-Za-z0-9]+$/;
/** Real ids are about 66 characters. Anything much longer isn't one, so it costs no Stripe call. */
const MAX_SESSION_ID_LENGTH = 200;

/** True if `value` looks like a Checkout Session id. Checked before calling Stripe (D-28). */
export function isSessionId(value: unknown): value is string {
  return typeof value === 'string' && value.length <= MAX_SESSION_ID_LENGTH && SESSION_ID.test(value);
}

/** What `toSessionSummary` reads, in one retrieve: the plan and its name, the renewal date and the receipt. */
export const SUMMARY_EXPAND = ['line_items.data.price.product', 'subscription', 'invoice'];

/**
 * Success only when Stripe says the session is complete and paid. Complete but unpaid is `processing`.
 * Throws (the route answers 503) for anything it can't read with certainty, so an odd session never looks like success.
 */
export function toSessionSummary(session: Stripe.Checkout.Session): SessionSummary {
  switch (session.status) {
    case 'expired':
      return { state: 'expired' };
    case 'open': {
      const plan = planOf(session);
      if (!plan) throw new Error('Checkout Session line item is not a Bulu plan');
      return { state: 'open', ...plan };
    }
    case 'complete': {
      // Success is decided by status and payment_status alone: the plan details below are display-only, so null if unreadable.
      const planName = productName(session);
      if (session.payment_status !== 'paid' && session.payment_status !== 'no_payment_required') {
        return { state: 'processing', planName };
      }
      if (session.amount_total === null || session.currency !== CURRENCY) {
        throw new Error('Checkout Session has no amount in our currency');
      }
      const { subscription, invoice } = session;
      // The pinned API version keeps the period end on the subscription item, not the Subscription (A2).
      const periodEnd = typeof subscription === 'object' ? subscription?.items.data[0]?.current_period_end : undefined;
      const { planId = null, interval = null } = planOf(session) ?? {};
      return {
        state: 'complete',
        planId,
        planName,
        interval,
        amount: { amount: session.amount_total, currency: CURRENCY },
        email: session.customer_details?.email ?? null,
        nextBillingDate: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
        receiptUrl: (typeof invoice === 'object' && invoice?.hosted_invoice_url) || null,
      };
    }
    default:
      throw new Error(`Unexpected Checkout Session status: ${session.status}`);
  }
}

/** A Bulu session always has exactly one line item: our Price. */
function firstPrice(session: Stripe.Checkout.Session): Stripe.Price | null {
  return session.line_items?.data[0]?.price ?? null;
}

function planOf(session: Stripe.Checkout.Session): { planId: PlanId; interval: Interval } | null {
  const price = firstPrice(session);
  if (!price) return null;
  const fromKey = parseLookupKey(price.lookup_key);
  if (fromKey) return fromKey;
  // A re-priced plan's older Price loses its lookup key (seed transfers it), but stays on the plan's Product (D-19).
  const planId = planFromProductId(typeof price.product === 'string' ? price.product : price.product?.id);
  const interval = intervalFromStripe(price.recurring?.interval);
  return planId && interval ? { planId, interval } : null;
}

function productName(session: Stripe.Checkout.Session): string | null {
  const product = firstPrice(session)?.product;
  return product && typeof product === 'object' && !product.deleted ? product.name : null;
}
