import { loadStripe, type Stripe } from '@stripe/stripe-js';

// Reading the variable here is what makes Vite inline the publishable key into the bundle (AC-10).
const publishableKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;

let stripe: Promise<Stripe | null> | undefined;

/** Stripe.js, loaded once per page, or null when the build has no publishable key. */
export function getStripe(): Promise<Stripe | null> | null {
  if (!publishableKey) return null;
  stripe ??= loadStripe(publishableKey).catch((error: unknown) => {
    // Forget a failed load (ad blocker, offline) so Try again fetches Stripe.js again.
    stripe = undefined;
    throw error;
  });
  return stripe;
}
