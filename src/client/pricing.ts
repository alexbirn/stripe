// Money helpers for the price display (D-21). Every amount comes from /api/plans in cents; the client holds none.
import type { Money, Plan } from '../shared/plans';

export function formatMoney({ amount, currency }: Money): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount / 100);
}

/** What an annual price works out to per month, rounded to the cent. */
export function monthlyEquivalent(annual: Money): Money {
  return { ...annual, amount: Math.round(annual.amount / 12) };
}

/** What annual billing saves against 12 monthly payments. */
export function annualSaving(plan: Plan): Money {
  const { monthly, annual } = plan.prices;
  return { ...annual, amount: monthly.amount * 12 - annual.amount };
}

/**
 * The "Save N%" for the billing switch: the smallest plan's saving, rounded down, so it never overstates any plan.
 * `null` when there is nothing to claim.
 */
export function savingPercent(plans: Plan[]): number | null {
  if (plans.length === 0) return null;
  const percents = plans.map((plan) => (annualSaving(plan).amount * 100) / (plan.prices.monthly.amount * 12));
  const percent = Math.floor(Math.min(...percents));
  return percent > 0 ? percent : null;
}
