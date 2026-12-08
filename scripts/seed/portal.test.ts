import { describe, expect, it } from 'vitest';
import { LOOKUP_KEYS } from '../../src/shared/plans.js';
import { desiredPortalConfiguration, portalAction, type ExistingPortalConfiguration } from './portal.js';

// price_<lookup key>, e.g. price_bulu_basic_monthly.
const PRICE_IDS = Object.fromEntries(LOOKUP_KEYS.map((key) => [key, `price_${key}`]));
const desired = desiredPortalConfiguration(PRICE_IDS);

// An active configuration as Stripe returns it for the desired params.
function existing(overrides: Partial<ExistingPortalConfiguration> = {}): ExistingPortalConfiguration {
  return {
    id: 'bpc_1',
    created: 1_800_000_000,
    features: {
      customer_update: { enabled: false },
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      subscription_cancel: {
        enabled: true,
        mode: 'at_period_end',
        proration_behavior: 'none',
        cancellation_reason: { enabled: true, options: ['too_expensive', 'missing_features', 'switched_service', 'unused', 'other'] },
      },
      subscription_update: {
        enabled: true,
        default_allowed_updates: ['price'],
        proration_behavior: 'always_invoice',
        schedule_at_period_end: { conditions: [{ type: 'decreasing_item_amount' }, { type: 'shortening_interval' }] },
        products: [
          { product: 'bulu_basic', prices: ['price_bulu_basic_monthly', 'price_bulu_basic_annual'] },
          { product: 'bulu_standard', prices: ['price_bulu_standard_monthly', 'price_bulu_standard_annual'] },
          { product: 'bulu_premium', prices: ['price_bulu_premium_monthly', 'price_bulu_premium_annual'] },
        ],
      },
    },
    ...overrides,
  };
}

function withSubscriptionUpdate(overrides: Record<string, unknown>): ExistingPortalConfiguration {
  const base = existing();
  return { ...base, features: { ...base.features, subscription_update: { ...base.features.subscription_update, ...overrides } } };
}

describe('desiredPortalConfiguration', () => {
  it('is tagged so the seed and the server can find it (D-29)', () => {
    expect(desired).toMatchObject({ name: 'Bulu', metadata: { app: 'bulu' } });
  });

  it('offers each plan its own monthly and annual price (AC-1)', () => {
    expect(desired.features.subscription_update?.products).toEqual([
      { product: 'bulu_basic', prices: ['price_bulu_basic_monthly', 'price_bulu_basic_annual'] },
      { product: 'bulu_standard', prices: ['price_bulu_standard_monthly', 'price_bulu_standard_annual'] },
      { product: 'bulu_premium', prices: ['price_bulu_premium_monthly', 'price_bulu_premium_annual'] },
    ]);
  });

  it('charges upgrades now and schedules downgrades at period end (D-30)', () => {
    expect(desired.features.subscription_update).toMatchObject({
      proration_behavior: 'always_invoice',
      schedule_at_period_end: { conditions: [{ type: 'decreasing_item_amount' }, { type: 'shortening_interval' }] },
    });
  });

  it('cancels at period end, asking for a reason (AC-5)', () => {
    expect(desired.features.subscription_cancel).toMatchObject({
      enabled: true,
      mode: 'at_period_end',
      cancellation_reason: { enabled: true },
    });
  });

  it('refuses to configure the portal without all six prices', () => {
    const { bulu_premium_annual: _missing, ...five } = PRICE_IDS;

    expect(() => desiredPortalConfiguration(five)).toThrow('bulu_premium_annual');
  });
});

describe('portalAction', () => {
  it('creates the configuration when there is none', () => {
    expect(portalAction([], desired)).toEqual({ kind: 'create', deactivate: [] });
  });

  it('leaves a matching configuration unchanged', () => {
    expect(portalAction([existing()], desired)).toEqual({ kind: 'unchanged', id: 'bpc_1', deactivate: [] });
  });

  it('ignores the order of products, prices and conditions', () => {
    const reordered = withSubscriptionUpdate({
      products: [
        { product: 'bulu_premium', prices: ['price_bulu_premium_annual', 'price_bulu_premium_monthly'] },
        { product: 'bulu_basic', prices: ['price_bulu_basic_annual', 'price_bulu_basic_monthly'] },
        { product: 'bulu_standard', prices: ['price_bulu_standard_monthly', 'price_bulu_standard_annual'] },
      ],
      schedule_at_period_end: { conditions: [{ type: 'shortening_interval' }, { type: 'decreasing_item_amount' }] },
    });

    expect(portalAction([reordered], desired).kind).toBe('unchanged');
  });

  it('updates a configuration whose proration drifted, naming the field', () => {
    expect(portalAction([withSubscriptionUpdate({ proration_behavior: 'create_prorations' })], desired)).toEqual({
      kind: 'update',
      id: 'bpc_1',
      changed: ['subscription_update.proration_behavior'],
      deactivate: [],
    });
  });

  it('updates a configuration whose price set changed (e.g. after a re-price)', () => {
    const stale = withSubscriptionUpdate({
      products: [
        { product: 'bulu_basic', prices: ['price_old', 'price_bulu_basic_annual'] },
        { product: 'bulu_standard', prices: ['price_bulu_standard_monthly', 'price_bulu_standard_annual'] },
        { product: 'bulu_premium', prices: ['price_bulu_premium_monthly', 'price_bulu_premium_annual'] },
      ],
    });

    expect(portalAction([stale], desired)).toMatchObject({ kind: 'update', changed: ['subscription_update.products'] });
  });

  it('keeps the oldest of several configurations and deactivates the rest, so exactly one stays active (AC-1)', () => {
    const newer = existing({ id: 'bpc_new', created: 1_800_000_500 });
    const oldest = existing({ id: 'bpc_old', created: 1_700_000_000 });
    const middle = existing({ id: 'bpc_mid', created: 1_750_000_000 });

    expect(portalAction([newer, oldest, middle], desired)).toEqual({
      kind: 'unchanged',
      id: 'bpc_old',
      deactivate: ['bpc_mid', 'bpc_new'],
    });
  });
});
