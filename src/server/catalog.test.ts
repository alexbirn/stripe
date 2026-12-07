import { afterEach, describe, expect, it, vi } from 'vitest';
import { INTERVALS, PLAN_IDS, STRIPE_INTERVAL, lookupKey, productId, type Interval, type PlanId } from '../shared/plans.js';
import {
  CatalogIncompleteError,
  CatalogUnavailableError,
  createCatalog,
  toPlansResponse,
  type CatalogPrice,
} from './catalog.js';

const AMOUNTS: Record<PlanId, Record<Interval, number>> = {
  basic: { monthly: 899, annual: 8999 },
  standard: { monthly: 1499, annual: 14999 },
  premium: { monthly: 1999, annual: 19999 },
};

// Shaped like a `prices.list` result with `expand: ['data.product']`, Stripe ids included.
function price(plan: PlanId, interval: Interval): CatalogPrice {
  const fixture = {
    id: `price_${plan}_${interval}`,
    active: true,
    lookup_key: lookupKey(plan, interval),
    unit_amount: AMOUNTS[plan][interval],
    currency: 'usd',
    recurring: { interval: STRIPE_INTERVAL[interval] },
    product: {
      id: productId(plan),
      active: true,
      name: `Bulu ${plan}`,
      description: `About ${plan}.`,
      marketing_features: [{ name: `${plan} feature 1` }, { name: `${plan} feature 2` }],
    },
  };
  return fixture;
}

const allPrices = (): CatalogPrice[] =>
  PLAN_IDS.flatMap((plan) => INTERVALS.map((interval) => price(plan, interval)));

describe('toPlansResponse', () => {
  it('returns the plans in display order whatever order Stripe lists them in', () => {
    const { plans } = toPlansResponse(allPrices().reverse());

    expect(plans.map((plan) => plan.id)).toEqual(['basic', 'standard', 'premium']);
  });

  it('maps each plan to its copy and its prices in cents', () => {
    const basic = toPlansResponse(allPrices()).plans[0];

    expect(basic).toEqual({
      id: 'basic',
      name: 'Bulu basic',
      description: 'About basic.',
      features: ['basic feature 1', 'basic feature 2'],
      recommended: false,
      prices: { monthly: { amount: 899, currency: 'usd' }, annual: { amount: 8999, currency: 'usd' } },
    });
  });

  it('flags only the standard plan as recommended', () => {
    const { plans } = toPlansResponse(allPrices());

    expect(plans.filter((plan) => plan.recommended).map((plan) => plan.id)).toEqual(['standard']);
  });

  it('exposes no Stripe object ids', () => {
    const json = JSON.stringify(toPlansResponse(allPrices()));

    expect(json).not.toMatch(/price_|prod_|bulu_/);
  });

  it('fails, naming the key, when a lookup key has no price', () => {
    const prices = allPrices().filter((p) => p.lookup_key !== 'bulu_premium_annual');

    expect(() => toPlansResponse(prices)).toThrow(new CatalogIncompleteError(['bulu_premium_annual']));
  });

  it('fails when a price bills on the wrong interval', () => {
    const prices = allPrices().map((p) =>
      p.lookup_key === 'bulu_basic_monthly' ? { ...p, recurring: { interval: 'year' } } : p,
    );

    expect(() => toPlansResponse(prices)).toThrow(new CatalogIncompleteError(['bulu_basic_monthly']));
  });

  it("fails when a lookup key is moved onto another plan's product", () => {
    const premiumProduct = price('premium', 'annual').product;
    const prices = allPrices().map((p) =>
      p.lookup_key === 'bulu_basic_annual' ? { ...p, product: premiumProduct } : p,
    );

    expect(() => toPlansResponse(prices)).toThrow(new CatalogIncompleteError(['bulu_basic_annual']));
  });
});

describe('createCatalog', () => {
  const TTL = 60_000;

  const RETRY = 10_000;

  function setup() {
    let time = 0;
    const fetchPrices = vi.fn(async () => allPrices());
    const catalog = createCatalog({ fetchPrices, ttlMs: TTL, retryAfterMs: RETRY, now: () => time });
    return { catalog, fetchPrices, advance: (ms: number) => (time += ms) };
  }

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('serves a fresh catalog from the cache', async () => {
    const { catalog, fetchPrices, advance } = setup();

    await catalog.get();
    advance(TTL - 1);
    await catalog.get();

    expect(fetchPrices).toHaveBeenCalledTimes(1);
  });

  it('refetches once the cache has expired', async () => {
    const { catalog, fetchPrices, advance } = setup();

    await catalog.get();
    advance(TTL);
    fetchPrices.mockResolvedValueOnce(allPrices().map((p) => ({ ...p, unit_amount: 100 })));
    const refreshed = await catalog.get();

    expect(fetchPrices).toHaveBeenCalledTimes(2);
    expect(refreshed.plans[0].prices.monthly.amount).toBe(100);
  });

  it('serves the stale catalog, with a warning, when a refresh fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { catalog, fetchPrices, advance } = setup();
    const first = await catalog.get();
    advance(TTL);
    fetchPrices.mockRejectedValueOnce(new Error('Stripe is down'));

    await expect(catalog.get()).resolves.toEqual(first);
    expect(warn).toHaveBeenCalledOnce();
  });

  it('waits retryAfterMs before asking Stripe again after a failed refresh', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { catalog, fetchPrices, advance } = setup();
    await catalog.get();
    advance(TTL);
    fetchPrices.mockRejectedValueOnce(new Error('Stripe is down'));
    await catalog.get();

    advance(RETRY - 1);
    await catalog.get();
    expect(fetchPrices).toHaveBeenCalledTimes(2);

    advance(1);
    await catalog.get();
    expect(fetchPrices).toHaveBeenCalledTimes(3);
  });

  it('shares one in-flight fetch between concurrent callers', async () => {
    const { catalog, fetchPrices } = setup();

    const results = await Promise.all([catalog.get(), catalog.get(), catalog.get()]);

    expect(fetchPrices).toHaveBeenCalledTimes(1);
    expect(results[1]).toBe(results[0]);
  });

  it('throws when the first fetch fails and nothing is cached', async () => {
    const { catalog, fetchPrices } = setup();
    fetchPrices.mockRejectedValueOnce(new Error('Stripe is down'));

    await expect(catalog.get()).rejects.toThrow(CatalogUnavailableError);
  });
});
