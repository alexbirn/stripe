import { describe, expect, it } from 'vitest';
import type { Plan, PlanId } from '../shared/plans';
import { annualSaving, formatDate, formatMoney, monthlyEquivalent, savingPercent } from './pricing';

const usd = (amount: number) => ({ amount, currency: 'usd' as const });

function plan(id: PlanId, monthly: number, annual: number): Plan {
  return {
    id,
    name: `Bulu ${id}`,
    description: '',
    features: [],
    recommended: false,
    prices: { monthly: usd(monthly), annual: usd(annual) },
  };
}

// The seeded catalog (spec, AC example data).
const basic = plan('basic', 899, 8999);
const standard = plan('standard', 1499, 14999);
const premium = plan('premium', 1999, 19999);

describe('formatMoney', () => {
  it.each([
    [899, '$8.99'],
    [19999, '$199.99'],
    [50, '$0.50'],
  ])('formats %i cents as %s', (cents, expected) => {
    expect(formatMoney(usd(cents))).toBe(expected);
  });
});

describe('monthlyEquivalent', () => {
  it.each([
    [8999, '$7.50'],
    [19999, '$16.67'],
  ])('divides %i cents by 12, rounded to the cent', (cents, expected) => {
    expect(formatMoney(monthlyEquivalent(usd(cents)))).toBe(expected);
  });
});

describe('annualSaving', () => {
  it.each([
    [basic, 1789],
    [standard, 2989],
    [premium, 3989],
  ])('is 12 monthly payments minus the annual price for $id', (p, cents) => {
    expect(annualSaving(p)).toEqual(usd(cents));
  });
});

describe('savingPercent', () => {
  it('rounds the catalog (16.6%) down to 16', () => {
    expect(savingPercent([basic, standard, premium])).toBe(16);
  });

  it('uses the smallest saving so it never overstates (16.6% and 20% give 16)', () => {
    expect(savingPercent([basic, plan('premium', 1000, 9600)])).toBe(16);
  });

  it('is null when no plan saves', () => {
    expect(savingPercent([plan('basic', 1000, 12000), plan('standard', 1000, 12000)])).toBeNull();
  });
});

describe('formatDate', () => {
  it('writes the month out in full', () => {
    expect(formatDate('2027-12-08T12:00:00.000Z')).toBe('December 8, 2027');
  });

  // Stripe's portal and receipts show UTC dates; in US time zones this instant is still December 7,
  // and east of UTC the late one is already December 9.
  it('uses the UTC calendar day', () => {
    expect(formatDate('2027-12-08T02:50:22.000Z')).toBe('December 8, 2027');
    expect(formatDate('2027-12-08T23:30:00.000Z')).toBe('December 8, 2027');
  });
});
