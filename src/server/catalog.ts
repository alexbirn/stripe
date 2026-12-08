// GET /api/plans data: Stripe Prices (by lookup key) + their Products' copy, behind a TTL cache (D-16, D-18).
// The same cache resolves the Price a Checkout Session bills (D-25); Price ids never leave the server.
import Stripe from 'stripe';
import {
  CURRENCY,
  LOOKUP_KEYS,
  PLAN_IDS,
  RECOMMENDED_PLAN,
  STRIPE_INTERVAL,
  lookupKey,
  productId,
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
  id: string;
  active: boolean;
  name: string;
  description: string | null;
  marketing_features: Array<{ name?: string }>;
}

/** The Price fields the API reads, with the product expanded. A `Stripe.Price` satisfies this. */
export interface CatalogPrice {
  id: string;
  active: boolean;
  lookup_key: string | null;
  unit_amount: number | null;
  currency: string;
  recurring: { interval: string } | null;
  product: string | CatalogProduct | { deleted: true };
}

type UsablePrice = CatalogPrice & { unit_amount: number; product: CatalogProduct };

/** Some lookup keys have no active recurring USD Price on their plan's active Product. */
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

/** The API response, plus each lookup key's Price id for checkout. Built from the same validated Prices. */
export interface Catalog {
  plans: PlansResponse;
  priceIds: Record<string, string>;
}

/** Maps the six Prices to the catalog. All six must be usable: a plan is never shown, or sold, without a real price. */
export function toCatalog(prices: readonly CatalogPrice[]): Catalog {
  const byKey = new Map(prices.map((price) => [price.lookup_key, price]));
  const missingKeys: string[] = [];
  const priceIds: Record<string, string> = {};
  const usablePrice = (plan: PlanId, interval: Interval): UsablePrice | undefined => {
    const key = lookupKey(plan, interval);
    const price = byKey.get(key);
    if (price && isUsable(price, plan, interval)) {
      priceIds[key] = price.id;
      return price;
    }
    missingKeys.push(key);
    return undefined;
  };

  const plans = PLAN_IDS.flatMap((id) => {
    const monthly = usablePrice(id, 'monthly');
    const annual = usablePrice(id, 'annual');
    return monthly && annual ? [toPlan(id, monthly, annual)] : [];
  });
  if (missingKeys.length > 0) throw new CatalogIncompleteError(missingKeys);
  return { plans: { plans }, priceIds };
}

// The product check stops a lookup key moved onto another Product (e.g. in the Dashboard) from pairing
// one plan's copy with another plan's price, which Checkout would then bill (D-19).
function isUsable(price: CatalogPrice, plan: PlanId, interval: Interval): price is UsablePrice {
  const { product } = price;
  return (
    price.active &&
    price.currency === CURRENCY &&
    price.recurring?.interval === STRIPE_INTERVAL[interval] &&
    price.unit_amount !== null &&
    typeof product === 'object' &&
    !product.deleted &&
    product.id === productId(plan) &&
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
  /** After a failed refresh, how long to keep serving the stale catalog before asking Stripe again. */
  retryAfterMs?: number;
  now?: () => number;
}

const FIVE_MINUTES = 5 * 60 * 1000;
const THIRTY_SECONDS = 30 * 1000;

/**
 * Caches the plans for `ttlMs` (AC-6: Dashboard edits show within 5 minutes).
 * When a refresh fails, a stale catalog beats an error (AC-7), and Stripe isn't asked again for `retryAfterMs`.
 * Concurrent callers share one in-flight fetch, so an outage costs one Stripe call, not one per visitor.
 */
export function createCatalog({
  fetchPrices,
  ttlMs = FIVE_MINUTES,
  retryAfterMs = THIRTY_SECONDS,
  now = Date.now,
}: CatalogOptions) {
  let cached: { catalog: Catalog; fetchedAt: number } | undefined;
  let retryAt = 0;
  let inFlight: Promise<Catalog> | undefined;

  async function refresh(): Promise<Catalog> {
    try {
      const catalog = toCatalog(await fetchPrices());
      cached = { catalog, fetchedAt: now() };
      return catalog;
    } catch (error) {
      const reason = logSafeReason(error);
      if (!cached) throw new CatalogUnavailableError(reason);
      retryAt = now() + retryAfterMs;
      console.warn(`Plans catalog refresh failed (${reason}); serving the cached catalog.`);
      return cached.catalog;
    }
  }

  function load(): Promise<Catalog> {
    const time = now();
    if (cached && (time - cached.fetchedAt < ttlMs || time < retryAt)) return Promise.resolve(cached.catalog);
    inFlight ??= refresh().finally(() => {
      inFlight = undefined;
    });
    return inFlight;
  }

  return {
    async get(): Promise<PlansResponse> {
      return (await load()).plans;
    },
    /** The id of the validated Price for a plan and interval. Only the server calls this. */
    async priceId(plan: PlanId, interval: Interval): Promise<string> {
      return (await load()).priceIds[lookupKey(plan, interval)];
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
export function logSafeReason(error: unknown): string {
  if (error instanceof Stripe.errors.StripeError) {
    return error.code ? `${error.type}: ${error.code}` : error.type;
  }
  return error instanceof Error ? error.message : String(error);
}
