// The Customer Portal's rules, versioned in code (D-29), and the pure diff against what Stripe holds. No I/O.
import type Stripe from 'stripe';
import { INTERVALS, PLAN_IDS, lookupKey, productId } from '../../src/shared/plans.js';

/** The fields of an active Stripe portal configuration the seed compares. A `Stripe.BillingPortal.Configuration` satisfies this. */
export interface ExistingPortalConfiguration {
  id: string;
  created: number;
  features: PortalFeatures;
}

/** A list as Stripe params allow it to be sent (`Emptyable`) or a configuration returns it. */
type List<T> = readonly T[] | '' | null | undefined;

/** What both the create params and a retrieved configuration say about the features the seed owns. */
interface PortalFeatures {
  customer_update?: { enabled?: boolean };
  invoice_history?: { enabled?: boolean };
  payment_method_update?: { enabled?: boolean };
  subscription_cancel?: {
    enabled?: boolean;
    mode?: string;
    proration_behavior?: string;
    cancellation_reason?: { enabled?: boolean; options?: List<string> };
  };
  subscription_update?: {
    enabled?: boolean;
    default_allowed_updates?: List<string>;
    proration_behavior?: string;
    schedule_at_period_end?: { conditions?: List<{ type: string }> };
    products?: List<{ product: string; prices: readonly string[] }>;
  };
}

export type PortalAction =
  | { kind: 'create'; deactivate: string[] }
  | { kind: 'update'; id: string; changed: string[]; deactivate: string[] }
  | { kind: 'unchanged'; id: string; deactivate: string[] };

/**
 * Bulu's portal: switch between the six prices, update the card, see invoices, cancel at period end with a reason.
 * `priceIds` maps each lookup key to its live Price id.
 */
export function desiredPortalConfiguration(priceIds: Readonly<Record<string, string>>): Stripe.BillingPortal.ConfigurationCreateParams {
  const missing = PLAN_IDS.flatMap((plan) => INTERVALS.map((interval) => lookupKey(plan, interval))).filter((key) => !priceIds[key]);
  if (missing.length > 0) throw new Error(`No active price for ${missing.join(', ')}`);
  return {
    name: 'Bulu',
    metadata: { app: 'bulu' },
    business_profile: { headline: 'Manage your Bulu subscription' },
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
        // Upgrades are invoiced now; downgrades (cheaper or shorter) wait for period end (D-30).
        proration_behavior: 'always_invoice',
        schedule_at_period_end: { conditions: [{ type: 'decreasing_item_amount' }, { type: 'shortening_interval' }] },
        // Each plan lists only its own Prices (D-19), so the portal offers exactly the six Bulu prices.
        products: PLAN_IDS.map((plan) => ({
          product: productId(plan),
          prices: INTERVALS.map((interval) => priceIds[lookupKey(plan, interval)]),
        })),
      },
    },
  };
}

/** Create, update or leave the Bulu configuration. Of several, the oldest is kept and the rest deactivated, so exactly one stays (AC-1). */
export function portalAction(
  existing: readonly ExistingPortalConfiguration[],
  desired: Stripe.BillingPortal.ConfigurationCreateParams,
): PortalAction {
  const [kept, ...extras] = [...existing].sort((a, b) => a.created - b.created);
  const deactivate = extras.map((configuration) => configuration.id);
  if (!kept) return { kind: 'create', deactivate };
  const want = ownedFields(desired.features);
  const have = ownedFields(kept.features);
  const changed = Object.keys(want).filter((field) => want[field] !== have[field]);
  return changed.length > 0 ? { kind: 'update', id: kept.id, changed, deactivate } : { kind: 'unchanged', id: kept.id, deactivate };
}

/** The owned fields as comparable strings. Lists are sorted: Stripe may return them in another order. */
function ownedFields(features: PortalFeatures): Record<string, string> {
  const { subscription_cancel: cancel, subscription_update: update } = features;
  return {
    customer_update: `${features.customer_update?.enabled}`,
    invoice_history: `${features.invoice_history?.enabled}`,
    payment_method_update: `${features.payment_method_update?.enabled}`,
    subscription_cancel: `${cancel?.enabled} ${cancel?.mode} ${cancel?.proration_behavior}`,
    'subscription_cancel.cancellation_reason': `${cancel?.cancellation_reason?.enabled} ${sorted(cancel?.cancellation_reason?.options)}`,
    subscription_update: `${update?.enabled} ${sorted(update?.default_allowed_updates)}`,
    'subscription_update.proration_behavior': `${update?.proration_behavior}`,
    'subscription_update.schedule_at_period_end': sorted(
      (update?.schedule_at_period_end?.conditions || []).map((condition) => condition.type),
    ),
    'subscription_update.products': sorted(
      (update?.products || []).map(({ product, prices }) => `${product}:${sorted(prices)}`),
    ),
  };
}

function sorted(list: List<string>): string {
  return [...(list || [])].sort().join(',');
}
