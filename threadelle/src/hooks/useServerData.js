import { useCallback, useEffect, useRef, useState } from 'react';
import { API_BASE_URL } from '../config';
import * as api from '../services/api';
import { useToast } from '../context/ToastContext';

const EMPTY = { orders: [], designs: [], payments: [] };

// the server sends picture addresses relative to the backend folder
export const fileUrl = (path) => (path ? API_BASE_URL + '/' + path : '');
export const withUrls = (d) => ({
  ...d,
  url: fileUrl(d.url),
  preview: fileUrl(d.preview),
  layers: (d.layers || []).map((l) => ({ ...l, url: fileUrl(l.url) })), // pictures of a design-editor layout
});

// Loads the orders, designs and payments from the database and keeps them fresh.
// Pages see the lists change right away (optimistic update); if the server says no,
// the lists are loaded again and an error message is shown.
// run() answers true or false, so pages show their success message only when it is true.
export default function useServerData() {
  const toast = useToast();
  const [lists, setLists] = useState(EMPTY);
  const [status, setStatus] = useState('loading'); // 'loading' | 'ready' | 'error'
  const [error, setError] = useState('');
  const listsRef = useRef(lists);
  const generation = useRef(0); // goes up whenever we change something, so older downloads can be ignored

  const apply = useCallback((next) => {
    listsRef.current = next;
    setLists(next);
  }, []);

  const refresh = useCallback(async () => {
    const started = generation.current;
    try {
      const [o, d, p] = await Promise.all([api.getOrders(), api.getDesigns(), api.getPayments()]);
      // we changed something while this was loading: these lists are already out of date
      if (started !== generation.current) return;
      apply({ orders: o.orders, designs: d.designs.map(withUrls), payments: p.payments });
      setStatus('ready');
      setError('');
    } catch (e) {
      // a failed background refresh keeps showing the data we already have
      if (listsRef.current === EMPTY) {
        setStatus('error');
        setError(e.message);
      }
    }
  }, [apply]);

  // load once, then again every 20 seconds and whenever the tab is opened again
  useEffect(() => {
    const first = setTimeout(refresh, 0);
    const timer = setInterval(refresh, 20000);
    const onVisible = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refresh]);

  // Show a change at once, then ask the server. On a problem: message + reload.
  const run = useCallback(
    async (optimistic, call) => {
      generation.current++;
      if (optimistic) apply(optimistic(listsRef.current));
      try {
        const result = await call();
        generation.current++;
        await refresh();
        return result || true;   // true = the server accepted the change
      } catch (e) {
        toast(e.message, 'error');
        generation.current++;
        await refresh();
        return false;            // false = the server said no (the message is already shown)
      }
    },
    [apply, refresh, toast]
  );

  return { ...lists, listsRef, status, error, refresh, run, retry: () => { setStatus('loading'); refresh(); } };
}
