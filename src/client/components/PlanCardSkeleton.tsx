/** A placeholder with the same rows as PlanCard, so nothing jumps when the plans arrive. No amounts, no actions (AC-5). */
export function PlanCardSkeleton() {
  return (
    <div className="plan-card plan-card--skeleton" aria-hidden="true">
      <div className="plan-card__header">
        <span className="skeleton skeleton--title" />
      </div>
      <div className="plan-card__description">
        <span className="skeleton skeleton--line" />
        <span className="skeleton skeleton--line skeleton--short skeleton--wide-only" />
      </div>
      <div className="price">
        <span className="skeleton skeleton--price" />
      </div>
      <div className="feature-list">
        <span className="skeleton skeleton--line" />
        <span className="skeleton skeleton--line" />
        <span className="skeleton skeleton--line" />
        <span className="skeleton skeleton--line skeleton--short" />
      </div>
      <span className="skeleton skeleton--button plan-card__action" />
    </div>
  );
}
