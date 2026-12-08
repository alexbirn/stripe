import { describe, expect, it } from 'vitest';
import { INTERVALS, PLAN_IDS, isInterval, isPlanId, lookupKey, parseLookupKey } from './plans.js';

describe('isPlanId', () => {
  it.each(['basic', 'standard', 'premium'])('accepts %s', (value) => {
    expect(isPlanId(value)).toBe(true);
  });

  it.each(['gold', 'weekly', '', null, 'BASIC'])('rejects %j', (value) => {
    expect(isPlanId(value)).toBe(false);
  });
});

describe('isInterval', () => {
  it.each(['monthly', 'annual'])('accepts %s', (value) => {
    expect(isInterval(value)).toBe(true);
  });

  it.each(['gold', 'weekly', '', null, 'BASIC'])('rejects %j', (value) => {
    expect(isInterval(value)).toBe(false);
  });
});

describe('parseLookupKey', () => {
  it.each(PLAN_IDS.flatMap((planId) => INTERVALS.map((interval) => [planId, interval] as const)))(
    'reads back %s %s',
    (planId, interval) => {
      expect(parseLookupKey(lookupKey(planId, interval))).toEqual({ planId, interval });
    },
  );

  it.each(['bulu_gold_annual', 'bulu_standard_weekly', 'acme_standard_annual', 'bulu_standard', 'bulu_standard_annual_x', '', null, 42])(
    'rejects %j',
    (value) => {
      expect(parseLookupKey(value)).toBeNull();
    },
  );
});
