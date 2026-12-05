import { useCallback, useEffect, useState } from 'react';
import { api } from './api';

/** Загрузка данных с API с состояниями loading / error */
export function useFetch(path, options, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const load = useCallback(async () => {
    if (!path) return;
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      setState({ data: await api(path, options), loading: false, error: null });
    } catch (error) {
      setState({ data: null, loading: false, error });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, JSON.stringify(options)]);
  useEffect(() => { load(); }, [load, ...deps]);
  return { ...state, reload: load };
}
