/** The seed only ever writes to a test-mode account (AC-4): secret or restricted test keys. */
export function isTestModeKey(key: string | undefined): key is string {
  return key !== undefined && (key.startsWith('sk_test_') || key.startsWith('rk_test_'));
}
