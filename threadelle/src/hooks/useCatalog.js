import { useEffect, useState } from 'react';
import { buildCatalog } from '../data/catalog';
import { getSettings } from '../services/api';

// Loads the current prices from the database.
// Returns { status: 'loading' | 'ready' | 'error', catalog, message, retry }
export default function useCatalog() {
  const [state, setState] = useState({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const settings = await getSettings();
        if (!cancelled) setState({ status: 'ready', catalog: buildCatalog(settings.prices) });
      } catch (error) {
        if (!cancelled) setState({ status: 'error', message: error.message });
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  function retry() {
    setState({ status: 'loading' });
    setAttempt((n) => n + 1);
  }

  return { ...state, retry };
}
