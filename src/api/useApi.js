import { useState, useEffect, useCallback } from 'react';
import { apiRequest } from './client.js';

export function useApi(url, options = {}) {
  const { enabled = true, deps = [] } = options;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(Boolean(enabled && url));
  const [error, setError] = useState(null);

  const refetch = useCallback(async () => {
    if (!url || !enabled) return null;
    setLoading(true);
    setError(null);
    try {
      const result = await apiRequest(url, { silent: options.silent });
      setData(result);
      return result;
    } catch (err) {
      setError(err);
      return null;
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, enabled, ...deps]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  return { data, loading, error, refetch, setData };
}
