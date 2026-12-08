// GET /api/checkout-sessions/:id: maps a retrieved Checkout Session to the return page's summary (D-27, D-28).
// Pure, so every state is unit-tested; the route does the Stripe call.
import type Stripe from 'stripe';
import { CURRENCY, parseLookupKey, type Interval, type PlanId, type SessionSummary } from '../shared/plans.js';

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
    case 'open':
      return { state: 'open', ...planOf(session) };
    case 'complete': {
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
      const { planId, interval } = planOf(session);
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
function firstPrice(session: Stripe.Checkout.Session): Stripe.Price {
  const price = session.line_items?.data[0]?.price;
  if (!price) throw new Error('Checkout Session has no line item');
  return price;
}

function planOf(session: Stripe.Checkout.Session): { planId: PlanId; interval: Interval } {
  const plan = parseLookupKey(firstPrice(session).lookup_key);
  if (!plan) throw new Error('Checkout Session line item is not a Bulu plan');
  return plan;
}

function productName(session: Stripe.Checkout.Session): string {
  const { product } = firstPrice(session);
  if (typeof product === 'string' || product.deleted) throw new Error('Checkout Session product is not expanded');
  return product.name;
}
