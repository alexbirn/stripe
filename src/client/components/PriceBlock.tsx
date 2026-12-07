import type { Interval, Plan } from '../../shared/plans';
import { annualSaving, formatMoney, monthlyEquivalent } from '../pricing';

interface Props {
  plan: Plan;
  interval: Interval;
  /** "$149.99 billed yearly" (order summary) instead of "$149.99/year" (plan card). */
  billed?: boolean;
}

/** The price for one interval (D-21): what it charges first; annual adds the monthly equivalent and the real saving. */
export function PriceBlock({ plan, interval, billed = false }: Props) {
  const price = plan.prices[interval];
  const annual = interval === 'annual';
  const period = billed ? (annual ? ' billed yearly' : ' billed monthly') : annual ? '/year' : '/month';
  const saving = annualSaving(plan);

  return (
    <div className="price">
      <p className="price__main">
        <span className="price__amount">{formatMoney(price)}</span>
        <span className="price__period">{period}</span>
      </p>
      {annual && (
        <p className="price__detail">
          {formatMoney(monthlyEquivalent(price))}/month
          {saving.amount > 0 && <> · Save {formatMoney(saving)} a year</>}
        </p>
      )}
    </div>
  );
}
