// Seed-only input (D-16): the copy and amounts `npm run seed` writes to Stripe.
// After seeding, Stripe is the source of truth; Dashboard edits show on the site without a deploy.
import type { Interval, PlanId } from '../src/shared/plans.js';

export interface PlanDefinition {
  name: string;
  description: string;
  features: readonly string[];
  /** USD cents. */
  amounts: Record<Interval, number>;
}

export type Catalog = Record<PlanId, PlanDefinition>;

export const CATALOG: Catalog = {
  basic: {
    name: 'Bulu Basic',
    description: 'The full Bulu library, with ads.',
    features: ['Full on-demand library', 'Ad-supported', '1 screen at a time', 'HD streaming'],
    amounts: { monthly: 899, annual: 8999 },
  },
  standard: {
    name: 'Bulu Standard',
    description: 'Everything in Basic, without the ads.',
    features: ['Full on-demand library', 'No ads', '2 screens at a time', 'Full HD streaming'],
    amounts: { monthly: 1499, annual: 14999 },
  },
  premium: {
    name: 'Bulu Premium',
    description: 'The best of Bulu: 4K, more screens and downloads.',
    features: ['No ads', '4 screens at a time', '4K Ultra HD + HDR', 'Downloads to watch offline'],
    amounts: { monthly: 1999, annual: 19999 },
  },
};

/** The custom Stripe Product id for a plan, e.g. `bulu_basic`. */
export function productId(plan: PlanId): string {
  return `bulu_${plan}`;
}
