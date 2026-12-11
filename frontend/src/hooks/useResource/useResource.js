import { useCallback, useEffect, useRef, useState } from 'react';
import { parseApiError } from '../../services/api/api';

/**
 * Carrega dados da API e expõe { data, loading, error, reload }.
 * "loader" deve ser estável (useCallback) — quando ele muda, os dados são recarregados.
 */
export function useResource(loader, initial = null) {
  const [state, setState] = useState({ data: initial, loading: true, error: '' });
  const latest = useRef(0);

  const reload = useCallback(async () => {
    latest.current += 1;
    const call = latest.current;
    setState((s) => ({ ...s, loading: true, error: '' }));
    try {
      const data = await loader();
      if (call === latest.current) setState({ data, loading: false, error: '' });
    } catch (err) {
      if (call === latest.current) setState((s) => ({ ...s, loading: false, error: parseApiError(err).message }));
    }
  }, [loader]);

  useEffect(() => {
    let active = true;
    latest.current += 1;
    const call = latest.current;

    loader()
      .then((data) => active && call === latest.current && setState({ data, loading: false, error: '' }))
      .catch((err) => active && call === latest.current && setState((s) => ({ ...s, loading: false, error: parseApiError(err).message })));

    return () => {
      active = false;
    };
  }, [loader]);

  return { ...state, reload };
}
