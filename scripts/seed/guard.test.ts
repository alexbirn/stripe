import { describe, expect, it } from 'vitest';
import { isTestModeKey } from './guard.js';

describe('isTestModeKey', () => {
  it.each([undefined, '', 'sk_live_abc', 'rk_live_abc', 'pk_test_abc', 'not-a-key'])('refuses %j', (key) => {
    expect(isTestModeKey(key)).toBe(false);
  });

  it.each(['sk_test_abc', 'rk_test_abc'])('allows %s', (key) => {
    expect(isTestModeKey(key)).toBe(true);
  });
});
