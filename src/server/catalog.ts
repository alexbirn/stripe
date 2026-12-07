// GET /api/plans data: Stripe Prices (by lookup key) + their Products' copy, behind a TTL cache (D-16, D-18).
import Stripe from 'stripe';
import {
  CURRENCY,
  LOOKUP_KEYS,
  PLAN_IDS,
  RECOMMENDED_PLAN,
  STRIPE_INTERVAL,
  lookupKey,
  type Interval,
  type Money,
  type Plan,
  type PlanId,
  type PlansResponse,
} from '../shared/plans.js';
import { getStripe } from './stripe.js';

/** The Product fields the API reads. A `Stripe.Product` satisfies this. */
interface CatalogProduct {
  deleted?: void;
  active: boolean;
  name: string;
  description: string | null;
  marketing_features: Array<{ name?: string }>;
}

/** The Price fields the API reads, with the product expanded. A `Stripe.Price` satisfies this. */
export interface CatalogPrice {
  active: boolean;
  lookup_key: string | null;
  unit_amount: number | null;
  currency: string;
  recurring: { interval: string } | null;
  product: string | CatalogProduct | { deleted: true };
}

type UsablePrice = CatalogPrice & { unit_amount: number; product: CatalogProduct };

/** Some lookup keys have no active recurring USD Price on an active Product. */
export class CatalogIncompleteError extends Error {
  override name = 'CatalogIncompleteError';

  constructor(missingKeys: readonly string[]) {
    super(`No usable price for ${missingKeys.join(', ')}`);
  }
}

/** The catalog could not be loaded and there is no cached copy to fall back on. */
export class CatalogUnavailableError extends Error {
  override name = 'CatalogUnavailableError';
}

/** Maps the six Prices to the API response. All six must be usable: a plan is never shown without a real price. */
export function toPlansResponse(prices: readonly CatalogPrice[]): PlansResponse {
  const byKey = new Map(prices.map((price) => [price.lookup_key, price]));
  const missingKeys: string[] = [];
  const usablePrice = (plan: PlanId, interval: Interval): UsablePrice | undefined => {
    const key = lookupKey(plan, interval);
    const price = byKey.get(key);
    if (price && isUsable(price, interval)) return price;
    missingKeys.push(key);
    return undefined;
  };

  const plans = PLAN_IDS.flatMap((id) => {
    const monthly = usablePrice(id, 'monthly');
    const annual = usablePrice(id, 'annual');
    return monthly && annual ? [toPlan(id, monthly, annual)] : [];
  });
  if (missingKeys.length > 0) throw new CatalogIncompleteError(missingKeys);
  return { plans };
}

function isUsable(price: CatalogPrice, interval: Interval): price is UsablePrice {
  const { product } = price;
  return (
    price.active &&
    price.currency === CURRENCY &&
    price.recurring?.interval === STRIPE_INTERVAL[interval] &&
    price.unit_amount !== null &&
    typeof product === 'object' &&
    !product.deleted &&
    product.active
  );
}

function toPlan(id: PlanId, monthly: UsablePrice, annual: UsablePrice): Plan {
  const { name, description, marketing_features } = monthly.product;
  return {
    id,
    name,
    description: description ?? '',
    features: marketing_features.flatMap((feature) => (feature.name ? [feature.name] : [])),
    recommended: id === RECOMMENDED_PLAN,
    prices: { monthly: toMoney(monthly), annual: toMoney(annual) },
  };
}

function toMoney(price: UsablePrice): Money {
  return { amount: price.unit_amount, currency: CURRENCY };
}

interface CatalogOptions {
  fetchPrices: () => Promise<readonly CatalogPrice[]>;
  ttlMs?: number;
  now?: () => number;
}

const FIVE_MINUTES = 5 * 60 * 1000;

/**
 * Caches the plans for `ttlMs` (AC-6: Dashboard edits show within 5 minutes).
 * When a refresh fails, a stale catalog beats an error (AC-7).
 */
export function createCatalog({ fetchPrices, ttlMs = FIVE_MINUTES, now = Date.now }: CatalogOptions) {
  let cached: { plans: PlansResponse; fetchedAt: number } | undefined;

  return {
    async get(): Promise<PlansResponse> {
      if (cached && now() - cached.fetchedAt < ttlMs) return cached.plans;
      try {
        const plans = toPlansResponse(await fetchPrices());
        cached = { plans, fetchedAt: now() };
        return plans;
      } catch (error) {
        const reason = logSafeReason(error);
        if (!cached) throw new CatalogUnavailableError(reason);
        console.warn(`Plans catalog refresh failed (${reason}); serving the cached catalog.`);
        return cached.plans;
      }
    },
  };
}

/** One Stripe call for all six Prices and their Products. */
export async function fetchLivePrices(): Promise<readonly CatalogPrice[]> {
  const { data } = await getStripe().prices.list({
    lookup_keys: [...LOOKUP_KEYS],
    active: true,
    expand: ['data.product'],
    limit: 10,
  });
  return data;
}

/** A log-safe reason. Stripe errors are reduced to their type and code so no request detail is logged. */
function logSafeReason(error: unknown): string {
  if (error instanceof Stripe.errors.StripeError) {
    return error.code ? `${error.type}: ${error.code}` : error.type;
  }
  return error instanceof Error ? error.message : String(error);
}
