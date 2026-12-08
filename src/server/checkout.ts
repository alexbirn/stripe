// POST /api/checkout-sessions, as pure functions: what the client may ask for, and the session it gets (D-25).
import type Stripe from 'stripe';
import { isInterval, isPlanId, type Interval, type PlanId } from '../shared/plans.js';

/** Checkout's look, versioned in code because CSS can't cross Stripe's iframe (D-24). */
export const CHECKOUT_BRANDING = {
  background_color: '#0E0B1F',
  button_color: '#FF6B5A',
  border_style: 'pill',
  font_family: 'inter',
} as const satisfies Stripe.Checkout.SessionCreateParams.BrandingSettings;

/** The plan and interval from an untrusted body, or null. Any other field (a Price id, an amount, a quantity) is ignored. */
export function parseCheckoutRequest(body: unknown): { planId: PlanId; interval: Interval } | null {
  if (typeof body !== 'object' || body === null) return null;
  const { planId, interval } = body as Record<string, unknown>;
  return isPlanId(planId) && isInterval(interval) ? { planId, interval } : null;
}

/** The origin for return_url: APP_ORIGIN when set, else the request's own (dev only: its Host header is client-controlled). */
export function publicOrigin(appOrigin: string | undefined, requestOrigin: string): string {
  return appOrigin?.trim().replace(/\/+$/, '') || requestOrigin;
}

/** One unit of the catalog Price, embedded. Payment methods come from the Dashboard (D-7) and Checkout creates the Customer. */
export function checkoutSessionParams({ priceId, origin }: { priceId: string; origin: string }): Stripe.Checkout.SessionCreateParams {
  return {
    mode: 'subscription',
    ui_mode: 'embedded_page',
    line_items: [{ price: priceId, quantity: 1 }],
    return_url: `${origin}/return?session_id={CHECKOUT_SESSION_ID}`,
    // USD whatever the account's Dashboard default (D-7).
    adaptive_pricing: { enabled: false },
    branding_settings: CHECKOUT_BRANDING,
  };
}
