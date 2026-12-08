// GET /api/checkout-sessions/:id: maps a retrieved Checkout Session to the return page's summary (D-27, D-28, D-31).
// Pure, so every state is unit-tested; the route does the Stripe call.
import type Stripe from 'stripe';
import {
  CURRENCY,
  intervalFromStripe,
  parseLookupKey,
  planFromProductId,
  type Interval,
  type Money,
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

/**
 * What `toSessionSummary` reads, in one retrieve: the checkout's plan and its name, the subscription as it is now, and the
 * receipt. The subscription item's Product would be a fifth level, beyond Stripe's expand limit, so names come from the catalog.
 */
export const SUMMARY_EXPAND = ['line_items.data.price.product', 'subscription', 'invoice'];

type SubscriptionDisplay = Extract<SessionSummary, { state: 'complete' }>['subscription'];

/**
 * Success only when Stripe says the session is complete and paid. Complete but unpaid is `processing`.
 * Throws (the route answers 503) for anything it can't read with certainty, so an odd session never looks like success.
 * A complete session shows its subscription as it is now (D-31); `planNames` (from the catalog) names a switched plan.
 */
export function toSessionSummary(
  session: Stripe.Checkout.Session,
  planNames: Partial<Record<PlanId, string>> = {},
): SessionSummary {
  switch (session.status) {
    case 'expired':
      return { state: 'expired' };
    case 'open': {
      const price = firstPrice(session);
      const plan = price && planOf(price);
      if (!plan) throw new Error('Checkout Session line item is not a Bulu plan');
      return { state: 'open', ...plan };
    }
    case 'complete': {
      // Success is decided by status and payment_status alone: the plan details below are display-only, so null if unreadable.
      const checkoutPlanName = productName(session);
      if (session.payment_status !== 'paid' && session.payment_status !== 'no_payment_required') {
        return { state: 'processing', planName: checkoutPlanName };
      }
      if (session.amount_total === null || session.currency !== CURRENCY) {
        throw new Error('Checkout Session has no amount in our currency');
      }
      const { invoice } = session;
      const subscription = typeof session.subscription === 'object' ? session.subscription : null;
      // The pinned API version keeps the period end on the subscription item, not the Subscription (A2).
      const item = subscription?.items.data[0];
      const checkoutPrice = firstPrice(session);
      // The current price after any portal switch; the checkout's own price only when the subscription isn't expanded.
      const price = item?.price ?? checkoutPrice;
      const { planId = null, interval = null } = (price && planOf(price)) ?? {};
      const checkoutPlanId = checkoutPrice && planOf(checkoutPrice)?.planId;
      // The catalog names any plan; the checkout's Product names only the plan bought at checkout.
      const planName = planId ? (planNames[planId] ?? (planId === checkoutPlanId ? checkoutPlanName : null)) : null;
      const display = subscriptionDisplay(subscription);
      const periodEnd = item?.current_period_end;
      return {
        state: 'complete',
        planId,
        planName,
        interval,
        amount: recurringAmount(item?.price) ?? { amount: session.amount_total, currency: CURRENCY },
        email: session.customer_details?.email ?? null,
        nextBillingDate: display === 'active' ? isoDate(periodEnd) : null,
        receiptUrl: (typeof invoice === 'object' && invoice?.hosted_invoice_url) || null,
        subscription: display,
        cancelDate: isoDate(subscription?.cancel_at ?? (subscription?.cancel_at_period_end ? periodEnd : null)),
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

function planOf(price: Stripe.Price): { planId: PlanId; interval: Interval } | null {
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

/** Display only: other statuses (past_due, unpaid…) count as active here; they're out of scope. */
function subscriptionDisplay(subscription: Stripe.Subscription | null): SubscriptionDisplay {
  if (!subscription) return 'active';
  if (subscription.status === 'canceled' || subscription.status === 'incomplete_expired') return 'ended';
  // Newer API versions may set cancel_at for an at-period-end cancellation, so read both.
  if (subscription.cancel_at || subscription.cancel_at_period_end) return 'canceling';
  return 'active';
}

/** What the subscription bills each period, when its price is in our currency. */
function recurringAmount(price: Stripe.Price | undefined): Money | null {
  return price && price.unit_amount !== null && price.currency === CURRENCY ? { amount: price.unit_amount, currency: CURRENCY } : null;
}

function isoDate(seconds: number | null | undefined): string | null {
  return seconds ? new Date(seconds * 1000).toISOString() : null;
}
