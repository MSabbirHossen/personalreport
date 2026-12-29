import { useState } from 'react';
import { errorKey, wasCancelled } from './errors.js';

/** Busy flag and error message for a form that calls something once. */
export function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      if (!wasCancelled(err)) setError(errorKey(err));
    } finally {
      setBusy(false);
    }
  };

  return { busy, error, setError, run };
}
