import { useCallback, useEffect, useState } from 'react';

import { ApiError } from '../api/client';

export interface AsyncState<T> {
  data: T | undefined;
  loading: boolean;
  error: ApiError | undefined;
  /** Runs the request again — for a retry button, or after a mutation. */
  reload: () => void;
}

/**
 * Runs an async function and tracks its state.
 *
 * Every screen gets the same `{ data, loading, error, reload }` shape, so loading
 * skeletons and error panels are consistent instead of hand-rolled per page.
 *
 * Results from a superseded request are discarded: if the filters change while a
 * search is in flight, the stale response must not overwrite the newer one.
 *
 * @param run the request. Memoise it with `useCallback`, since it is the dependency
 *            that decides when to re-fetch.
 */
export function useAsync<T>(run: () => Promise<T>): AsyncState<T> {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<ApiError>();
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  const reload = useCallback(() => {
    setAttempt((previous) => previous + 1);
  }, []);

  useEffect(() => {
    let current = true;

    /*
     * Fetching is the synchronisation with an external system that this rule
     * carves out: the request starts here, so the loading and error state has to
     * be reset here too. There is no earlier point that knows a new request is
     * about to begin.
     */
    /* oxlint-disable react/set-state-in-effect */
    setLoading(true);
    setError(undefined);
    /* oxlint-enable react/set-state-in-effect */

    run()
      .then((result) => {
        if (!current) return;
        setData(result);
      })
      .catch((caught: unknown) => {
        if (!current) return;
        setError(
          caught instanceof ApiError
            ? caught
            : new ApiError(0, 'UNKNOWN_ERROR', 'Something went wrong. Please try again.'),
        );
      })
      .finally(() => {
        if (!current) return;
        setLoading(false);
      });

    return () => {
      current = false;
    };
  }, [run, attempt]);

  return { data, loading, error, reload };
}
