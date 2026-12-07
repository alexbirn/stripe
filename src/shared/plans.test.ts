import { describe, expect, it } from 'vitest';
import { isInterval, isPlanId } from './plans.js';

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
