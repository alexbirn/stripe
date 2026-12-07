// npm run seed: create or reconcile Bulu's 3 Products and 6 Prices in a Stripe TEST account.
// Safe to re-run: objects that already match the catalog are left untouched (AC-2).
import Stripe from 'stripe';
import { CURRENCY, LOOKUP_KEYS, PLAN_IDS, productId } from '../src/shared/plans.js';
import { createStripeClient } from '../src/server/stripe.js';
import { CATALOG } from './catalog.js';
import { isTestModeKey } from './seed/guard.js';
import { reconcile, type Action, type DesiredPrice, type DesiredProduct } from './seed/reconcile.js';

const apiKey = process.env.STRIPE_SECRET_KEY;
if (!isTestModeKey(apiKey)) {
  console.error('Refusing to seed: STRIPE_SECRET_KEY must be a test-mode key (sk_test_ or rk_test_).');
  process.exit(1);
}
const stripe = createStripeClient(apiKey);

async function retrieveProduct(id: string): Promise<Stripe.Product | undefined> {
  try {
    return await stripe.products.retrieve(id);
  } catch (error) {
    if (error instanceof Stripe.errors.StripeInvalidRequestError && error.code === 'resource_missing') return undefined;
    throw error;
  }
}

function productParams({ name, description, features }: DesiredProduct) {
  return {
    name,
    description,
    marketing_features: features.map((feature) => ({ name: feature })),
    metadata: { app: 'bulu' },
  };
}

async function createPrice({ lookupKey, productId, amount, interval }: DesiredPrice): Promise<void> {
  await stripe.prices.create({
    product: productId,
    currency: CURRENCY,
    unit_amount: amount,
    recurring: { interval },
    lookup_key: lookupKey,
    // Takes the key from any Price that still holds it, including an archived one.
    transfer_lookup_key: true,
  });
}

/** Applies one action and returns its result row: object, outcome, details. */
async function apply(action: Action): Promise<[string, string, string]> {
  switch (action.kind) {
    case 'createProduct':
      await stripe.products.create({ id: action.product.id, ...productParams(action.product) });
      return [action.product.id, 'created', action.product.name];
    case 'updateProduct':
      await stripe.products.update(action.product.id, { ...productParams(action.product), active: true });
      return [action.product.id, 'updated', action.changed.join(', ')];
    case 'createPrice':
      await createPrice(action.price);
      return [action.price.lookupKey, 'created', formatPrice(action.price)];
    case 'replacePrice':
      await createPrice(action.price);
      await stripe.prices.update(action.previousPriceId, { active: false });
      return [action.price.lookupKey, 'replaced', `${action.changed.join(', ')}; archived ${action.previousPriceId}`];
    case 'unchanged':
      return [action.object, 'unchanged', ''];
  }
}

function formatPrice({ amount, interval }: DesiredPrice): string {
  return `${(amount / 100).toFixed(2)} ${CURRENCY.toUpperCase()} / ${interval}`;
}

function printRow(cells: readonly string[]): void {
  console.log(`${cells[0].padEnd(22)} ${cells[1].padEnd(10)} ${cells[2]}`.trimEnd());
}

try {
  const [products, { data: prices }] = await Promise.all([
    Promise.all(PLAN_IDS.map((plan) => retrieveProduct(productId(plan)))),
    stripe.prices.list({ lookup_keys: [...LOOKUP_KEYS], active: true, limit: 10 }),
  ]);
  const existingProducts = products.filter((product) => product !== undefined);

  // Rows print as each step completes, so a failure part-way still shows what was applied.
  printRow(['Object', 'Action', 'Details']);
  for (const action of reconcile(CATALOG, existingProducts, prices)) {
    printRow(await apply(action));
  }
} catch (error) {
  console.error(`Seed failed: ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
}
