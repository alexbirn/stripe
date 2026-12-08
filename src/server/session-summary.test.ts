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
      data: [{ price: { lookup_key: 'bulu_standard_annual', product: { name: 'Bulu Standard' } } }],
    },
    subscription: { items: { data: [{ current_period_end: 1828224000 }] } },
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
    ['a price without a lookup key', { line_items: { data: [{ price: { lookup_key: null, product: { name: 'X' } } }] } }],
    ['a foreign lookup key', { line_items: { data: [{ price: { lookup_key: 'acme_gold_weekly', product: { name: 'X' } } }] } }],
  ])('throws for an open session with %s', (_case, overrides) => {
    expect(() => toSessionSummary(session({ status: 'open', ...overrides }))).toThrow();
  });

  it('throws for a complete session whose product is not expanded', () => {
    const unexpanded = { line_items: { data: [{ price: { lookup_key: 'bulu_standard_annual', product: 'prod_1' } }] } };

    expect(() => toSessionSummary(session(unexpanded))).toThrow();
  });

  it('summarizes an expired session (AC-4)', () => {
    expect(toSessionSummary(session({ status: 'expired', payment_status: 'unpaid' }))).toStrictEqual({ state: 'expired' });
  });

  it.each([null, 'something_new'])('throws for status %j rather than guess', (status) => {
    expect(() => toSessionSummary(session({ status }))).toThrow();
  });
});
