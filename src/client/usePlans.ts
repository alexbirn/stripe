import { useCallback, useEffect, useState } from 'react';
import type { Plan } from '../shared/plans';
import { fetchPlans } from './api';

export type PlansState = { state: 'loading' } | { state: 'error' } | { state: 'ready'; plans: Plan[] };

// One request per session: `/` → `/checkout` reuses the result, so placeholders don't flash on navigation.
// A failure clears the cache, so the next attempt (Try again) asks the server again.
let request: Promise<Plan[]> | null = null;
let loaded: Plan[] | null = null;

function loadPlans(): Promise<Plan[]> {
  request ??= fetchPlans().then(
    ({ plans }) => (loaded = plans),
    (error: unknown) => {
      request = null;
      throw error;
    },
  );
  return request;
}

export function usePlans(): PlansState & { retry: () => void } {
  const [result, setResult] = useState<PlansState>(() => (loaded ? { state: 'ready', plans: loaded } : { state: 'loading' }));
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // The shared request may have finished between this render and the effect: use its result, don't wait forever.
    if (loaded) {
      setResult({ state: 'ready', plans: loaded });
      return;
    }
    let active = true;
    loadPlans().then(
      (plans) => active && setResult({ state: 'ready', plans }),
      () => active && setResult({ state: 'error' }),
    );
    return () => {
      active = false;
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setResult({ state: 'loading' });
    setAttempt((n) => n + 1);
  }, []);

  return { ...result, retry };
}
