import { useRef } from 'react';
import { useSearchParams } from 'react-router';
import { PLAN_IDS, isInterval, type Interval } from '../../shared/plans';
import { BillingToggle } from '../components/BillingToggle';
import { ErrorState } from '../components/ErrorState';
import { PlanCard } from '../components/PlanCard';
import { PlanCardSkeleton } from '../components/PlanCardSkeleton';
import { savingPercent } from '../pricing';
import { usePlans } from '../usePlans';

export function PlansPage() {
  const [params, setParams] = useSearchParams();
  const raw = params.get('interval');
  const interval: Interval = isInterval(raw) ? raw : 'monthly';
  const plans = usePlans();
  const region = useRef<HTMLDivElement>(null);

  // Monthly is the default, so it drops the param. `replace` keeps Back from filling up with toggles.
  function changeInterval(next: Interval) {
    setParams(next === 'monthly' ? {} : { interval: next }, { replace: true });
  }

  function retry() {
    region.current?.focus();
    plans.retry();
  }

  return (
    <>
      <title>Bulu · Choose your plan</title>
      <section className="hero">
        <p className="hero__eyebrow">Plans for every screen</p>
        <h1 className="hero__title">Stories worth staying up for.</h1>
        <p className="hero__lead">
          Every plan includes the full Bulu library. Pick how you watch, and change plans or cancel anytime.
        </p>
      </section>

      <BillingToggle
        value={interval}
        onChange={changeInterval}
        savePercent={plans.state === 'ready' ? savingPercent(plans.plans) : null}
      />

      <div ref={region} tabIndex={-1} className="plans" aria-busy={plans.state === 'loading'}>
        {plans.state === 'loading' && (
          <>
            <p className="visually-hidden" role="status">
              Loading plans…
            </p>
            {PLAN_IDS.map((id) => (
              <PlanCardSkeleton key={id} />
            ))}
          </>
        )}
        {plans.state === 'error' && <ErrorState onRetry={retry} />}
        {plans.state === 'ready' && plans.plans.map((plan) => <PlanCard key={plan.id} plan={plan} interval={interval} />)}
      </div>
    </>
  );
}
