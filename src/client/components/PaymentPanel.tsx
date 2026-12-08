import { EmbeddedCheckout, EmbeddedCheckoutProvider } from '@stripe/react-stripe-js';
import type { Stripe } from '@stripe/stripe-js';
import { useEffect, useRef, useState } from 'react';
import type { Interval, PlanId } from '../../shared/plans';
import { createCheckoutSession } from '../api';
import { getStripe } from '../stripe';
import { ErrorState } from './ErrorState';

type PanelState = { state: 'loading' } | { state: 'error' } | { state: 'ready'; stripe: Stripe; clientSecret: string };

// React StrictMode runs effects twice in dev. Sharing the in-flight request per plan, interval and attempt keeps that to
// one Checkout Session. Settled requests are dropped, so a later visit always gets a fresh session.
const requests = new Map<string, Promise<string>>();

function requestClientSecret(planId: PlanId, interval: Interval, attempt: number): Promise<string> {
  const key = `${planId}:${interval}:${attempt}`;
  let request = requests.get(key);
  if (!request) {
    request = createCheckoutSession(planId, interval).finally(() => requests.delete(key));
    requests.set(key, request);
  }
  return request;
}

interface Props {
  planId: PlanId;
  interval: Interval;
}

/**
 * Stripe Embedded Checkout for one plan and interval, in the panel BULU-3 reserved. Mount it with a key per choice:
 * a new choice is a new session (AC-9). It fetches the client secret itself, so a failed request shows our message, not
 * an empty iframe (AC-8).
 */
export function PaymentPanel({ planId, interval }: Props) {
  // Without a publishable key there is no form to show and retrying can't help (AC-10).
  const configured = getStripe() !== null;
  const [panel, setPanel] = useState<PanelState>({ state: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const region = useRef<HTMLElement>(null);

  useEffect(() => {
    // Read per attempt: a failed Stripe.js load is forgotten, so Try again loads it afresh.
    const stripePromise = getStripe();
    if (!stripePromise) return;
    let active = true;
    // Stripe.js blocked or offline is a failure too, never a blank provider.
    Promise.all([stripePromise, requestClientSecret(planId, interval, attempt)]).then(
      ([stripe, clientSecret]) => active && setPanel(stripe ? { state: 'ready', stripe, clientSecret } : { state: 'error' }),
      () => active && setPanel({ state: 'error' }),
    );
    return () => {
      active = false;
    };
  }, [planId, interval, attempt]);

  function retry() {
    region.current?.focus();
    setPanel({ state: 'loading' });
    setAttempt((n) => n + 1);
  }

  const failed = !configured || panel.state === 'error';

  return (
    <section ref={region} tabIndex={-1} className="checkout__payment" aria-label="Payment" aria-busy={!failed && panel.state === 'loading'}>
      {failed && <ErrorState message="Payment is temporarily unavailable." onRetry={configured ? retry : undefined} />}
      {!failed && panel.state === 'loading' && (
        <>
          <p className="visually-hidden" role="status">
            Loading secure payment…
          </p>
          <div className="skeleton payment-panel__placeholder" />
        </>
      )}
      {configured && panel.state === 'ready' && (
        <EmbeddedCheckoutProvider key={panel.clientSecret} stripe={panel.stripe} options={{ clientSecret: panel.clientSecret }}>
          <EmbeddedCheckout className="payment-panel__form" />
        </EmbeddedCheckoutProvider>
      )}
    </section>
  );
}
