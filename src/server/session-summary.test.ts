import type Stripe from 'stripe';
import { describe, expect, it } from 'vitest';
import { SUMMARY_EXPAND, isSessionId, toSessionSummary } from './session-summary.js';

describe('isSessionId', () => {
  it.each(['cs_test_a1B2c3', 'cs_live_a1B2c3', `cs_test_${'a'.repeat(66)}`])('accepts %s', (value) => {
    expect(isSessionId(value)).toBe(true);
  });

  it.each([
    ['empty', ''],
    ['another object id', 'pi_123abc'],
    ['a space', 'cs_test_abc def'],
    ['the prefix alone', 'cs_test_'],
    ['an unknown mode', 'cs_prod_abc'],
    ['a path', 'cs_test_../x'],
    ['a trailing newline', 'cs_test_abc\n'],
    ['too long', `cs_test_${'a'.repeat(300)}`],
    ['a non-string', 42],
  ])('rejects %s', (_case, value) => {
    expect(isSessionId(value)).toBe(false);
  });
});

describe('SUMMARY_EXPAND', () => {
  it('expands what the summary reads in one call', () => {
    expect(SUMMARY_EXPAND).toEqual(['line_items.data.price.product', 'subscription', 'invoice']);
  });
});

function standardAnnual(overrides: Record<string, unknown> = {}) {
  return {
    lookup_key: 'bulu_standard_annual',
    recurring: { interval: 'year' },
    product: { id: 'bulu_standard', name: 'Bulu Standard' },
    ...overrides,
  };
}

function withPrice(overrides: Record<string, unknown>) {
  return { line_items: { data: [{ price: standardAnnual(overrides) }] } };
}

// The expanded subscription as it is now. Its item's price carries the Product as an id: one level deeper is beyond expand.
function subscription(overrides: Record<string, unknown> = {}, price: Record<string, unknown> = {}) {
  return {
    status: 'active',
    cancel_at: null,
    cancel_at_period_end: false,
    items: {
      data: [{ current_period_end: 1828224000, price: standardAnnual({ product: 'bulu_standard', unit_amount: 14999, currency: 'usd', ...price }) }],
    },
    ...overrides,
  };
}

// A retrieved, expanded Standard annual session paid with 4242 (shapes as seen in the BULU-5 plan's read-only check).
function session(overrides: Record<string, unknown> = {}): Stripe.Checkout.Session {
  return {
    id: 'cs_test_a1',
    status: 'complete',
    payment_status: 'paid',
    amount_total: 14999,
    currency: 'usd',
    customer_details: { email: 'jenny@example.com' },
    line_items: {
      data: [{ price: standardAnnual() }],
    },
    subscription: subscription(),
    invoice: { hosted_invoice_url: 'https://invoice.stripe.com/i/acct_x/test_y' },
    ...overrides,
  } as unknown as Stripe.Checkout.Session;
}

describe('toSessionSummary', () => {
  it('summarizes a complete, paid session (AC-1)', () => {
    expect(toSessionSummary(session())).toStrictEqual({
      state: 'complete',
      planId: 'standard',
      planName: 'Bulu Standard',
      interval: 'annual',
      amount: { amount: 14999, currency: 'usd' },
      email: 'jenny@example.com',
      nextBillingDate: '2027-12-08T00:00:00.000Z',
      receiptUrl: 'https://invoice.stripe.com/i/acct_x/test_y',
      subscription: 'active',
      cancelDate: null,
    });
  });

  it('treats no_payment_required as complete', () => {
    expect(toSessionSummary(session({ payment_status: 'no_payment_required' })).state).toBe('complete');
  });

  it('tolerates a missing email, renewal date and receipt instead of hiding a real success', () => {
    const summary = toSessionSummary(session({ customer_details: null, subscription: 'sub_123', invoice: null }));

    expect(summary).toMatchObject({ state: 'complete', email: null, nextBillingDate: null, receiptUrl: null });
  });

  it('tolerates an expanded subscription without items', () => {
    const summary = toSessionSummary(session({ subscription: { items: { data: [] } } }));

    expect(summary).toMatchObject({ state: 'complete', nextBillingDate: null });
  });

  it.each(['unpaid', 'something_new'])('calls complete + %s processing, never success (AC-5)', (paymentStatus) => {
    expect(toSessionSummary(session({ payment_status: paymentStatus }))).toStrictEqual({
      state: 'processing',
      planName: 'Bulu Standard',
    });
  });

  it('gives an open session its plan and interval, to return to checkout (AC-3, AC-9)', () => {
    const open = session({ status: 'open', payment_status: 'unpaid', subscription: null, invoice: null });

    expect(toSessionSummary(open)).toStrictEqual({ state: 'open', planId: 'standard', interval: 'annual' });
  });

  it.each([
    ['no line items', { line_items: undefined }],
    ['an empty line item list', { line_items: { data: [] } }],
    ['no lookup key and a foreign product', withPrice({ lookup_key: null, product: { id: 'prod_x', name: 'X' } })],
    ['no lookup key and an unknown interval', withPrice({ lookup_key: null, recurring: { interval: 'week' } })],
    ['a foreign lookup key and product', withPrice({ lookup_key: 'acme_gold_weekly', product: 'prod_x' })],
  ])('throws for an open session with %s', (_case, overrides) => {
    expect(() => toSessionSummary(session({ status: 'open', ...overrides }))).toThrow();
  });

  // seed.ts transfers the lookup key to a replacement Price, so an older session's Price can have none.
  describe('after a re-price (lookup key moved to a newer Price)', () => {
    const repriced = withPrice({ lookup_key: null, recurring: { interval: 'month' } });

    it('reads an open session plan from its Product and interval', () => {
      expect(toSessionSummary(session({ status: 'open', ...repriced }))).toStrictEqual({
        state: 'open',
        planId: 'standard',
        interval: 'monthly',
      });
    });

    it('reads a complete session plan from its Product and interval', () => {
      expect(toSessionSummary(session({ ...repriced, subscription: 'sub_123' }))).toMatchObject({
        state: 'complete',
        planId: 'standard',
        interval: 'monthly',
      });
    });

    it("reads the subscription's current plan from its Product and interval", () => {
      const current = subscription({}, { lookup_key: null, recurring: { interval: 'month' }, unit_amount: 1499 });

      expect(toSessionSummary(session({ subscription: current }))).toMatchObject({
        planId: 'standard',
        interval: 'monthly',
        amount: { amount: 1499, currency: 'usd' },
      });
    });

    it('reads the plan from an unexpanded Product id too', () => {
      const unexpanded = { ...withPrice({ lookup_key: null, product: 'bulu_premium' }), subscription: 'sub_123' };

      expect(toSessionSummary(session(unexpanded))).toMatchObject({ planId: 'premium', interval: 'annual', planName: null });
    });
  });

  it.each([
    ['not expanded', 'bulu_standard'],
    ['deleted', { id: 'bulu_standard', deleted: true }],
  ])('still succeeds when the product is %s, without a plan name', (_case, product) => {
    expect(toSessionSummary(session(withPrice({ product })))).toMatchObject({
      state: 'complete',
      planId: 'standard',
      planName: null,
      interval: 'annual',
    });
  });

  it('never hides a paid session whose plan it cannot read', () => {
    const unknown = { ...withPrice({ lookup_key: null, product: 'prod_x', recurring: null }), subscription: 'sub_123' };

    expect(toSessionSummary(session(unknown))).toMatchObject({
      state: 'complete',
      planId: null,
      planName: null,
      interval: null,
      amount: { amount: 14999, currency: 'usd' },
    });
  });

  it('says processing without a plan name when the product is not expanded', () => {
    expect(toSessionSummary(session({ payment_status: 'unpaid', ...withPrice({ product: 'bulu_standard' }) }))).toStrictEqual({
      state: 'processing',
      planName: null,
    });
  });

  it.each([
    ['no amount', { amount_total: null }],
    ['another currency', { currency: 'eur' }],
  ])('throws for a paid session with %s', (_case, overrides) => {
    expect(() => toSessionSummary(session(overrides))).toThrow();
  });

  // After a change in the Customer Portal, the page shows the subscription as it is now (D-31, BULU-6 AC-6).
  describe('the subscription as it is now', () => {
    it('shows a switched plan with its recurring price and catalog name', () => {
      const switched = subscription({}, { lookup_key: 'bulu_premium_annual', product: 'bulu_premium', unit_amount: 19999 });

      expect(toSessionSummary(session({ subscription: switched }), { premium: 'Bulu Premium' })).toMatchObject({
        state: 'complete',
        planId: 'premium',
        planName: 'Bulu Premium',
        interval: 'annual',
        amount: { amount: 19999, currency: 'usd' },
        nextBillingDate: '2027-12-08T00:00:00.000Z',
        subscription: 'active',
      });
    });

    it("never labels a switched plan with the checkout's Product name", () => {
      const switched = subscription({}, { lookup_key: 'bulu_basic_monthly', product: 'bulu_basic', unit_amount: 899 });

      expect(toSessionSummary(session({ subscription: switched }))).toMatchObject({ planId: 'basic', planName: null });
    });

    it('bills the recurring price, not the first payment', () => {
      expect(toSessionSummary(session({ amount_total: 0 }))).toMatchObject({ amount: { amount: 14999, currency: 'usd' } });
    });

    it('shows a cancellation date from cancel_at instead of a next payment', () => {
      const canceling = subscription({ cancel_at: 1820000000 });

      expect(toSessionSummary(session({ subscription: canceling }))).toMatchObject({
        subscription: 'canceling',
        cancelDate: '2027-09-03T19:33:20.000Z',
        nextBillingDate: null,
      });
    });

    it('cancels at the period end when cancel_at_period_end is set', () => {
      const canceling = subscription({ cancel_at_period_end: true });

      expect(toSessionSummary(session({ subscription: canceling }))).toMatchObject({
        subscription: 'canceling',
        cancelDate: '2027-12-08T00:00:00.000Z',
        nextBillingDate: null,
      });
    });

    it.each(['canceled', 'incomplete_expired'])('says a %s subscription has ended', (status) => {
      expect(toSessionSummary(session({ subscription: subscription({ status }) }))).toMatchObject({
        state: 'complete',
        subscription: 'ended',
        nextBillingDate: null,
      });
    });

    it("falls back to the checkout's plan and amount when the subscription is not expanded", () => {
      expect(toSessionSummary(session({ subscription: 'sub_123' }))).toMatchObject({
        planId: 'standard',
        planName: 'Bulu Standard',
        interval: 'annual',
        amount: { amount: 14999, currency: 'usd' },
        nextBillingDate: null,
        subscription: 'active',
        cancelDate: null,
      });
    });

    it('decides success by the session alone (D-27)', () => {
      const ended = subscription({ status: 'canceled' });

      expect(toSessionSummary(session({ payment_status: 'unpaid' })).state).toBe('processing');
      expect(toSessionSummary(session({ subscription: ended })).state).toBe('complete');
    });
  });

  it('summarizes an expired session (AC-4)', () => {
    expect(toSessionSummary(session({ status: 'expired', payment_status: 'unpaid' }))).toStrictEqual({ state: 'expired' });
  });

  it.each([null, 'something_new'])('throws for status %j rather than guess', (status) => {
    expect(() => toSessionSummary(session({ status }))).toThrow();
  });
});
