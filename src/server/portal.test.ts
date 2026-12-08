import type Stripe from 'stripe';
import { describe, expect, it, vi } from 'vitest';
import {
  PortalNotConfiguredError,
  createPortalConfigurationFinder,
  parsePortalRequest,
  portalEligibility,
  portalReturnUrl,
} from './portal.js';

describe('parsePortalRequest', () => {
  it('reads the session id', () => {
    expect(parsePortalRequest({ sessionId: 'cs_test_a1B2c3' })).toBe('cs_test_a1B2c3');
  });

  it('ignores any other field, such as a customer id (D-11)', () => {
    expect(parsePortalRequest({ sessionId: 'cs_test_a1', customer: 'cus_someone_else' })).toBe('cs_test_a1');
  });

  it.each([
    ['no body', undefined],
    ['null', null],
    ['an array', ['cs_test_a1']],
    ['no session id', {}],
    ['a malformed id', { sessionId: 'cs_test_../x' }],
    ['another object id', { sessionId: 'cus_123' }],
    ['a number', { sessionId: 42 }],
  ])('rejects %s (AC-7)', (_case, body) => {
    expect(parsePortalRequest(body)).toBeNull();
  });
});

function session(overrides: Record<string, unknown> = {}): Stripe.Checkout.Session {
  return { status: 'complete', payment_status: 'paid', customer: 'cus_123', ...overrides } as unknown as Stripe.Checkout.Session;
}

describe('portalEligibility', () => {
  it("opens the portal for a complete, paid session's customer (AC-2)", () => {
    expect(portalEligibility(session())).toEqual({ customer: 'cus_123' });
  });

  it('treats no_payment_required as subscribed', () => {
    expect(portalEligibility(session({ payment_status: 'no_payment_required' }))).toEqual({ customer: 'cus_123' });
  });

  it.each([
    ['open', { status: 'open', payment_status: 'unpaid' }],
    ['expired', { status: 'expired', payment_status: 'unpaid' }],
    ['complete but unpaid', { payment_status: 'unpaid' }],
    ['without a customer', { customer: null }],
    ['with an expanded customer object', { customer: { id: 'cus_123' } }],
  ])('refuses a session that is %s (AC-7)', (_case, overrides) => {
    expect(portalEligibility(session(overrides))).toEqual({ error: 'not_subscribed' });
  });
});

describe('portalReturnUrl', () => {
  it('returns to the same success page (AC-2)', () => {
    expect(portalReturnUrl('https://bulu.example', 'cs_test_a1')).toBe('https://bulu.example/return?session_id=cs_test_a1');
  });
});

describe('createPortalConfigurationFinder', () => {
  const bulu = { id: 'bpc_bulu', metadata: { app: 'bulu' } };
  const other = { id: 'bpc_other', metadata: {} };

  it("finds the configuration tagged app: bulu, not the account's others (D-29)", async () => {
    const find = createPortalConfigurationFinder(async () => [other, { id: 'bpc_null', metadata: null }, bulu]);

    await expect(find()).resolves.toBe('bpc_bulu');
  });

  it('asks Stripe once, then reuses the id', async () => {
    const list = vi.fn(async () => [bulu]);
    const find = createPortalConfigurationFinder(list);

    await Promise.all([find(), find()]);
    await find();

    expect(list).toHaveBeenCalledTimes(1);
  });

  it('says the seed has not run when there is no Bulu configuration, and asks again next time', async () => {
    const list = vi.fn().mockResolvedValueOnce([other]).mockResolvedValueOnce([bulu]);
    const find = createPortalConfigurationFinder(list);

    await expect(find()).rejects.toBeInstanceOf(PortalNotConfiguredError);
    await expect(find()).resolves.toBe('bpc_bulu');
  });

  it('asks again after a Stripe failure', async () => {
    const list = vi.fn().mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce([bulu]);
    const find = createPortalConfigurationFinder(list);

    await expect(find()).rejects.toThrow('network');
    await expect(find()).resolves.toBe('bpc_bulu');
  });
});
