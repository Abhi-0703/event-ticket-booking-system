import { useEffect, useState } from 'react';

/**
 * The value, after it has stopped changing for `delay` milliseconds.
 *
 * Used so typing in the search box updates the input immediately but only issues a
 * request once the user pauses — one request per search rather than one per
 * keystroke.
 */
export function useDebounced<T>(value: T, delay = 300): T {
  const [settled, setSettled] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);

    // Each change cancels the pending update, so only the last one survives.
    return () => clearTimeout(timer);
  }, [value, delay]);

  return settled;
}
