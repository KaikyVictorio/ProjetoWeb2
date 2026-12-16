import { useCallback, useEffect, useState } from 'react';
import { getHome } from './api/homeService';

/** Carrega os dados da Home. Devolve { data, loading, error, reload }. */
export default function useHome() {
  const [estado, setEstado] = useState({ data: null, loading: true, error: null });
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    const ctrl = new AbortController();

    getHome({ signal: ctrl.signal })
      .then((data) => setEstado({ data, loading: false, error: null }))
      .catch((error) => {
        if (error.name === 'AbortError') return;
        setEstado({ data: null, loading: false, error });
      });

    return () => ctrl.abort();
  }, [tentativa]);

  const reload = useCallback(() => {
    setEstado((s) => ({ ...s, loading: true, error: null }));
    setTentativa((t) => t + 1);
  }, []);
  return { ...estado, reload };
}
