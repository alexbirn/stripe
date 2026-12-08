import { useRef } from 'react';
import { Link, useSearchParams } from 'react-router';
import { isInterval, isPlanId } from '../../shared/plans';
import { ErrorState } from '../components/ErrorState';
import { PaymentPanel } from '../components/PaymentPanel';
import { PlanCardSkeleton } from '../components/PlanCardSkeleton';
import { PriceBlock } from '../components/PriceBlock';
import { usePlans } from '../usePlans';

// The order summary for the chosen plan (D-22) beside Stripe Embedded Checkout. The check here keeps a bad link from
// creating a session (AC-8); the server validates the plan and interval again before creating one (D-25).
export function CheckoutPage() {
  const [params] = useSearchParams();
  const planId = params.get('plan');
  const interval = params.get('interval');
  const plans = usePlans();
  const region = useRef<HTMLDivElement>(null);

  if (!isPlanId(planId) || !isInterval(interval)) return <PlanUnavailable />;

  const plan = plans.state === 'ready' ? plans.plans.find((p) => p.id === planId) : undefined;
  if (plans.state === 'ready' && !plan) return <PlanUnavailable />;

  function retry() {
    region.current?.focus();
    plans.retry();
  }

  return (
    <>
      <title>Bulu · Checkout</title>
      <h1 className="page-title">Review your plan</h1>
      <div className="checkout">
        <div ref={region} tabIndex={-1} className="checkout__summary" aria-busy={plans.state === 'loading'}>
          {plans.state === 'loading' && (
            <>
              <p className="visually-hidden" role="status">
                Loading your plan…
              </p>
              <PlanCardSkeleton />
            </>
          )}
          {plans.state === 'error' && <ErrorState onRetry={retry} />}
          {plan && (
            <section className="plan-card summary" aria-labelledby="summary-name">
              <header className="plan-card__header">
                <h2 id="summary-name" className="plan-card__name">
                  {plan.name}
                </h2>
              </header>
              <p className="plan-card__description">{plan.description}</p>
              <PriceBlock plan={plan} interval={interval} billed />
              <ul className="feature-list">
                {plan.features.map((feature) => (
                  <li key={feature}>{feature}</li>
                ))}
              </ul>
              {/* Same addresses as the picker uses: monthly is the default, so it has no param. */}
              <Link className="text-link" to={interval === 'monthly' ? '/' : `/?interval=${interval}`}>
                Change plan
              </Link>
            </section>
          )}
        </div>
        {/* Mounts at once, in parallel with /api/plans. A new choice is a new panel and a new session (AC-9). */}
        <PaymentPanel key={`${planId}:${interval}`} planId={planId} interval={interval} />
      </div>
    </>
  );
}

function PlanUnavailable() {
  return (
    <section className="confirmation">
      <title>Bulu · Checkout</title>
      <h1 className="page-title">That plan isn't available</h1>
      <p className="confirmation__lead">The link may be out of date. Pick one of our plans to continue.</p>
      <div className="confirmation__actions">
        <Link className="button" to="/">
          See plans
        </Link>
      </div>
    </section>
  );
}
