import { useEffect, useState } from 'react';

/** A setting kept on this device. `oldKey` is where earlier versions of the app stored it. */
export function useStoredChoice<T extends string>(key: string, choices: readonly T[], initial: T, oldKey?: string) {
  const [choice, setChoice] = useState<T>(() => {
    try {
      const stored = localStorage.getItem(key) || (oldKey && localStorage.getItem(oldKey));
      return choices.find((c) => c === stored) ?? initial;
    } catch {
      return initial; // The browser blocks storage
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(key, choice);
    } catch {
      // The choice then lasts until the page is closed
    }
  }, [key, choice]);

  return [choice, setChoice] as const;
}
