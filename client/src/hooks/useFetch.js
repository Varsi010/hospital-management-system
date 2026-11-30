import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api';

/**
 * Loads data from a GET endpoint and tracks loading / error state.
 * Re-fetches whenever `path` or `query` change, or when reload() is called.
 * Pass path = null to skip fetching.
 */
export function useFetch(path, query, { enabled = true } = {}) {
  const [state, setState] = useState({ data: null, meta: null, loading: Boolean(path && enabled), error: null });
  const [tick, setTick] = useState(0);
  const key = JSON.stringify([path, query || null]);

  useEffect(() => {
    if (!path || !enabled) {
      setState((s) => ({ ...s, loading: false }));
      return undefined;
    }
    const controller = new AbortController();
    setState((s) => ({ ...s, loading: true, error: null }));
    api
      .get(path, query, { signal: controller.signal })
      .then((res) => setState({ data: res.data, meta: res.meta || null, loading: false, error: null }))
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setState((s) => ({ ...s, loading: false, error: err }));
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, tick, enabled]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  const setData = useCallback((updater) => setState((s) => ({ ...s, data: typeof updater === 'function' ? updater(s.data) : updater })), []);

  return { ...state, reload, setData };
}
