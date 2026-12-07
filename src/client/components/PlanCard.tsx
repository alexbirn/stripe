import { Link } from 'react-router';
import type { Interval, Plan } from '../../shared/plans';
import { PriceBlock } from './PriceBlock';

interface Props {
  plan: Plan;
  interval: Interval;
}

/** One plan from /api/plans. All copy comes from Stripe (D-16). */
export function PlanCard({ plan, interval }: Props) {
  // "Bulu Standard" → "Standard" for the button; the brand is already on the card.
  const shortName = plan.name.replace(/^Bulu\s+/, '');
  const headingId = `plan-${plan.id}`;

  return (
    <article className={plan.recommended ? 'plan-card plan-card--recommended' : 'plan-card'} aria-labelledby={headingId}>
      <header className="plan-card__header">
        <h2 id={headingId} className="plan-card__name">
          {plan.name}
        </h2>
        {plan.recommended && <p className="badge">Most popular</p>}
      </header>
      <p className="plan-card__description">{plan.description}</p>
      <PriceBlock plan={plan} interval={interval} />
      <ul className="feature-list">
        {plan.features.map((feature) => (
          <li key={feature}>{feature}</li>
        ))}
      </ul>
      {/* No aria-label: the accessible name must contain the visible text (WCAG 2.5.3); the card's heading gives context. */}
      <Link className="button plan-card__action" to={`/checkout?plan=${plan.id}&interval=${interval}`}>
        Choose {shortName}
      </Link>
    </article>
  );
}
