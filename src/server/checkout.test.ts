import { describe, expect, it } from 'vitest';
import { INTERVALS, PLAN_IDS } from '../shared/plans.js';
import { CHECKOUT_BRANDING, checkoutSessionParams, parseCheckoutRequest, publicOrigin } from './checkout.js';

describe('parseCheckoutRequest', () => {
  it.each(PLAN_IDS.flatMap((planId) => INTERVALS.map((interval) => [planId, interval] as const)))(
    'accepts %s %s',
    (planId, interval) => {
      expect(parseCheckoutRequest({ planId, interval })).toEqual({ planId, interval });
    },
  );

  it.each([
    ['an unknown plan', { planId: 'gold', interval: 'annual' }],
    ['an unknown interval', { planId: 'standard', interval: 'weekly' }],
    ['a plan in the wrong case', { planId: 'Standard', interval: 'annual' }],
    ['an interval in the wrong case', { planId: 'standard', interval: 'ANNUAL' }],
    ['a number', { planId: 1, interval: 'annual' }],
    ['a missing plan', { interval: 'annual' }],
    ['a missing interval', { planId: 'standard' }],
    ['an empty body', {}],
    ['a null body', null],
    ['an array', ['standard', 'annual']],
    ['a string', 'standard'],
  ])('rejects %s', (_case, body) => {
    expect(parseCheckoutRequest(body)).toBeNull();
  });

  it('drops every field but the plan and interval', () => {
    const body = { planId: 'standard', interval: 'annual', priceId: 'price_x', amount: 1, quantity: 9 };

    expect(parseCheckoutRequest(body)).toStrictEqual({ planId: 'standard', interval: 'annual' });
  });
});

describe('checkoutSessionParams', () => {
  const params = checkoutSessionParams({ priceId: 'price_123', origin: 'https://bulu.example' });

  it('creates an embedded subscription session for one unit of the Price', () => {
    expect(params).toEqual({
      mode: 'subscription',
      ui_mode: 'embedded_page',
      line_items: [{ price: 'price_123', quantity: 1 }],
      return_url: 'https://bulu.example/return?session_id={CHECKOUT_SESSION_ID}',
      adaptive_pricing: { enabled: false },
      branding_settings: CHECKOUT_BRANDING,
    });
  });

  it('brands the form like Bulu (D-24)', () => {
    expect(CHECKOUT_BRANDING).toEqual({
      background_color: '#0E0B1F',
      button_color: '#FF6B5A',
      border_style: 'pill',
      font_family: 'inter',
    });
  });

  it('leaves payment methods to the Dashboard and the Customer to Checkout (D-7, D-25)', () => {
    expect(params).not.toHaveProperty('payment_method_types');
    expect(params).not.toHaveProperty('customer');
    expect(params).not.toHaveProperty('success_url');
    expect(params).not.toHaveProperty('cancel_url');
  });
});

describe('publicOrigin', () => {
  it('prefers the configured origin over the request, without a trailing slash', () => {
    expect(publicOrigin('https://bulu.example/', 'https://evil.example')).toBe('https://bulu.example');
  });

  it.each([undefined, ''])('falls back to the request origin when unset (%j)', (appOrigin) => {
    expect(publicOrigin(appOrigin, 'http://localhost:4242')).toBe('http://localhost:4242');
  });
});
