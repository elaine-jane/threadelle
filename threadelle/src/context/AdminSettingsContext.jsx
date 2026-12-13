import { createContext, useContext, useEffect, useState } from 'react';
import { getSettings, saveSettings } from '../services/api';

// eslint-disable-next-line react-refresh/only-export-components
export const AdminSettingsContext = createContext(null);

// Loads the prices and costs from the database (settings.php) and saves changes back.
// status: 'loading' | 'ready' | 'error'
export function AdminSettingsProvider({ children }) {
  const [state, setState] = useState({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const settings = await getSettings();
        if (!cancelled) setState({ status: 'ready', prices: settings.prices, costs: settings.costs });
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

  // The database saves prices and costs together, so both are always sent
  async function save(prices, costs) {
    await saveSettings({ prices, costs });
    setState({ status: 'ready', prices, costs });
  }

  return <AdminSettingsContext.Provider value={{ ...state, retry, save }}>{children}</AdminSettingsContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAdminSettings() {
  return useContext(AdminSettingsContext);
}
