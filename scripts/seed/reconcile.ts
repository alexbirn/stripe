// Pure diff between the catalog and what Stripe holds. No I/O, so every case is unit-tested.
import { CURRENCY, INTERVALS, PLAN_IDS, STRIPE_INTERVAL, lookupKey } from '../../src/shared/plans.js';
import type { Interval, PlanId } from '../../src/shared/plans.js';
import { productId, type Catalog, type PlanDefinition } from '../catalog.js';

/** The Stripe Product fields the seed owns. A `Stripe.Product` satisfies this. */
export interface ExistingProduct {
  id: string;
  active: boolean;
  name: string;
  description: string | null;
  marketing_features: Array<{ name?: string }>;
}

/** An active Stripe Price that holds one of the catalog's lookup keys. A `Stripe.Price` satisfies this. */
export interface ExistingPrice {
  id: string;
  lookup_key: string | null;
  unit_amount: number | null;
  currency: string;
  recurring: { interval: string } | null;
  product: string | { id: string };
}

export interface DesiredProduct {
  id: string;
  name: string;
  description: string;
  features: readonly string[];
}

export interface DesiredPrice {
  lookupKey: string;
  productId: string;
  amount: number;
  interval: (typeof STRIPE_INTERVAL)[Interval];
}

export type Action =
  | { kind: 'createProduct'; product: DesiredProduct }
  | { kind: 'updateProduct'; product: DesiredProduct; changed: string[] }
  | { kind: 'createPrice'; price: DesiredPrice }
  // Amounts are immutable, so a changed Price is replaced and the old one archived (D-17).
  | { kind: 'replacePrice'; price: DesiredPrice; previousPriceId: string; changed: string[] }
  | { kind: 'unchanged'; object: string };

/** One action per Product and Price (9 in all), each Product before its Prices. */
export function reconcile(
  catalog: Catalog,
  products: readonly ExistingProduct[],
  prices: readonly ExistingPrice[],
): Action[] {
  return PLAN_IDS.flatMap((plan) => {
    const product = desiredProduct(plan, catalog[plan]);
    return [
      productAction(product, products.find((existing) => existing.id === product.id)),
      ...INTERVALS.map((interval) => {
        const price = desiredPrice(plan, interval, catalog[plan]);
        return priceAction(price, prices.find((existing) => existing.lookup_key === price.lookupKey));
      }),
    ];
  });
}

function desiredProduct(plan: PlanId, definition: PlanDefinition): DesiredProduct {
  const { name, description, features } = definition;
  return { id: productId(plan), name, description, features };
}

function desiredPrice(plan: PlanId, interval: Interval, definition: PlanDefinition): DesiredPrice {
  return {
    lookupKey: lookupKey(plan, interval),
    productId: productId(plan),
    amount: definition.amounts[interval],
    interval: STRIPE_INTERVAL[interval],
  };
}

function productAction(desired: DesiredProduct, existing: ExistingProduct | undefined): Action {
  if (!existing) return { kind: 'createProduct', product: desired };
  const changed = differences({
    name: desired.name !== existing.name,
    description: desired.description !== existing.description,
    features: !sameList(desired.features, existing.marketing_features.map((feature) => feature.name)),
    active: !existing.active,
  });
  return changed.length > 0 ? { kind: 'updateProduct', product: desired, changed } : { kind: 'unchanged', object: desired.id };
}

function priceAction(desired: DesiredPrice, existing: ExistingPrice | undefined): Action {
  if (!existing) return { kind: 'createPrice', price: desired };
  const existingProductId = typeof existing.product === 'string' ? existing.product : existing.product.id;
  const changed = differences({
    amount: desired.amount !== existing.unit_amount,
    currency: existing.currency !== CURRENCY,
    interval: desired.interval !== existing.recurring?.interval,
    product: desired.productId !== existingProductId,
  });
  return changed.length > 0
    ? { kind: 'replacePrice', price: desired, previousPriceId: existing.id, changed }
    : { kind: 'unchanged', object: desired.lookupKey };
}

function sameList(a: readonly unknown[], b: readonly unknown[]): boolean {
  return a.length === b.length && a.every((item, index) => item === b[index]);
}

/** The names of the fields whose check is true, in declaration order. */
function differences(checks: Record<string, boolean>): string[] {
  return Object.keys(checks).filter((field) => checks[field]);
}
