import { describe, expect, it } from 'vitest';
import { INTERVALS, PLAN_IDS, STRIPE_INTERVAL, lookupKey } from '../../src/shared/plans.js';
import { CATALOG, productId } from '../catalog.js';
import { reconcile, type ExistingPrice, type ExistingProduct } from './reconcile.js';

function matchingProducts(): ExistingProduct[] {
  return PLAN_IDS.map((plan) => ({
    id: productId(plan),
    active: true,
    name: CATALOG[plan].name,
    description: CATALOG[plan].description,
    marketing_features: CATALOG[plan].features.map((name) => ({ name })),
  }));
}

function matchingPrices(): ExistingPrice[] {
  return PLAN_IDS.flatMap((plan) =>
    INTERVALS.map((interval) => ({
      id: `price_${plan}_${interval}`,
      lookup_key: lookupKey(plan, interval),
      unit_amount: CATALOG[plan].amounts[interval],
      currency: 'usd',
      recurring: { interval: STRIPE_INTERVAL[interval] },
      product: productId(plan),
    })),
  );
}

const kinds = (actions: ReturnType<typeof reconcile>) => actions.map((action) => action.kind);

describe('reconcile', () => {
  it('creates 3 products and 6 prices in an empty account, each product before its prices', () => {
    expect(kinds(reconcile(CATALOG, [], []))).toEqual([
      'createProduct', 'createPrice', 'createPrice',
      'createProduct', 'createPrice', 'createPrice',
      'createProduct', 'createPrice', 'createPrice',
    ]);
  });

  it('reports all 9 objects unchanged when Stripe matches the catalog', () => {
    expect(kinds(reconcile(CATALOG, matchingProducts(), matchingPrices()))).toEqual(Array(9).fill('unchanged'));
  });

  it('replaces only the price whose amount drifted, naming the old price to archive', () => {
    const prices = matchingPrices().map((price) =>
      price.lookup_key === 'bulu_standard_annual' ? { ...price, unit_amount: 12999 } : price,
    );

    const changed = reconcile(CATALOG, matchingProducts(), prices).filter((action) => action.kind !== 'unchanged');

    expect(changed).toEqual([
      {
        kind: 'replacePrice',
        price: { lookupKey: 'bulu_standard_annual', productId: 'bulu_standard', amount: 14999, interval: 'year' },
        previousPriceId: 'price_standard_annual',
        changed: ['amount'],
      },
    ]);
  });

  it('updates only the product whose copy drifted', () => {
    const products = matchingProducts().map((product) =>
      product.id === 'bulu_premium' ? { ...product, description: 'Edited in the Dashboard.' } : product,
    );

    const changed = reconcile(CATALOG, products, matchingPrices()).filter((action) => action.kind !== 'unchanged');

    expect(changed).toEqual([
      expect.objectContaining({ kind: 'updateProduct', changed: ['description'], product: expect.objectContaining({ id: 'bulu_premium' }) }),
    ]);
  });

  it('reactivates an archived product', () => {
    const products = matchingProducts().map((product) =>
      product.id === 'bulu_basic' ? { ...product, active: false } : product,
    );

    const changed = reconcile(CATALOG, products, matchingPrices()).filter((action) => action.kind !== 'unchanged');

    expect(changed).toEqual([expect.objectContaining({ kind: 'updateProduct', changed: ['active'] })]);
  });
});
