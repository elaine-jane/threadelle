import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import DataGate from '../components/DataGate';
import { useToast } from './ToastContext';
import useMessages from '../hooks/useMessages';
import useServerData from '../hooks/useServerData';
import * as api from '../services/api';
import { loadMock, MOCK_KEY, saveMock } from '../services/mockStore';
import { unpaidOrders } from '../utils/admin';
import { addressesFromOrders } from '../utils/serverData';
import { today } from '../utils/format';

// eslint-disable-next-line react-refresh/only-export-components
export const AdminDataContext = createContext(null);

// Work out which server calls turn "from" into "to" for one order and its payments.
// (This is how Undo works too: it is just another change.)
async function sendOrderChanges(from, to) {
  const id = from.order.id;

  if (to.order.status !== from.order.status) {
    await api.setOrderStatus(id, to.order.status, to.order.status === 'cancelled' ? to.order.cancelReason || 'Cancelled by admin' : '');
  }
  if (to.order.due !== from.order.due) {
    await api.updateOrder(id, { due: to.order.due });
  }

  const nowIds = new Set(to.payments.map((p) => p.id));
  const beforeById = new Map(from.payments.map((p) => [p.id, p]));

  for (const p of from.payments) {
    if (nowIds.has(p.id)) continue;
    // cancelling an order already removes its unpaid payments on the server
    if (to.order.status === 'cancelled' && p.status === 'pending') continue;
    await api.deletePayment(p.id);
  }
  for (const p of to.payments) {
    const old = beforeById.get(p.id);
    if (!old) {
      await api.addPayment({ orderId: id, amount: p.amount, method: p.method, status: p.status === 'paid' ? 'paid' : 'pending' });
    } else if (old.status !== p.status || old.method !== p.method) {
      await api.updatePayment(p.id, { status: p.status, method: p.method || '', ref: p.ref || '' });
    }
  }
}

// Admins see the SAME database as the customer and staff dashboards, plus the
// team list and the price history (still kept in this browser).
export function AdminDataProvider({ children }) {
  const server = useServerData();
  const chat = useMessages();
  const sendChat = chat.send;
  const [mock, setMock] = useState(loadMock);
  const mockRef = useRef(mock);

  useEffect(() => {
    mockRef.current = mock;
    saveMock(mock);
  }, [mock]);

  // follow changes made by customers or staff in another tab
  useEffect(() => {
    function onStorage(event) {
      if (event.key === MOCK_KEY) setMock(loadMock());
    }
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const { run, listsRef } = server;

  // Registered accounts (customers, staff and admins) from the users table
  const toast = useToast();
  const [users, setUsers] = useState({ customers: [], team: [], roleChanges: [], status: 'loading', error: '' });

  const loadUsers = useCallback(async () => {
    try {
      const { customers, team, roleChanges } = await api.getUsers();
      setUsers({ customers, team, roleChanges: roleChanges || [], status: 'ready', error: '' });
    } catch (e) {
      setUsers((u) => (u.status === 'ready' ? u : { ...u, status: 'error', error: e.message }));
    }
  }, []);

  useEffect(() => {
    const first = setTimeout(loadUsers, 0);
    return () => clearTimeout(first);
  }, [loadUsers]);

  // Send one account change, then reload the list. Answers true (saved) or false (message shown).
  const saveUser = useCallback(
    async (call) => {
      try {
        await call();
        await loadUsers();
        return true;
      } catch (e) {
        toast(e.message, 'error');
        await loadUsers();
        return false;
      }
    },
    [loadUsers, toast]
  );

  const actions = useMemo(() => {
    const updateMock = (change) => setMock((m) => change(m));

    return {
      // CREATE: a payment reminder shows up in the customer's Messages
      async sendReminder(orderId, text) {
        if (!(await sendChat(orderId, text))) return false;
        return run(
          (l) => ({ ...l, orders: l.orders.map((o) => (o.id === orderId ? { ...o, lastReminder: today() } : o)) }),
          () => api.updateOrder(orderId, { lastReminder: today() })
        );
      },

      // Change one order (and, if you like, the payment list). Shows the change at once,
      // sends it to the server, and returns what was there before so it can be undone.
      async changeOrder(id, { patch = {}, payments, text, who }) {
        const lists = listsRef.current;
        const before = { order: lists.orders.find((o) => o.id === id), payments: lists.payments.filter((p) => p.orderId === id) };
        const entry = { at: new Date().toISOString(), who, text };
        const nextOrder = { ...before.order, ...patch, adminLog: [...(before.order.adminLog || []), entry] };
        const nextPayments = payments ? payments(lists.payments) : lists.payments;

        const saved = await run(
          (l) => ({ ...l, orders: l.orders.map((o) => (o.id === id ? nextOrder : o)), payments: nextPayments }),
          () => sendOrderChanges(before, { order: nextOrder, payments: nextPayments.filter((p) => p.orderId === id) })
        );
        return { before, saved };
      },

      // Undo: put an order (and its payments) back the way they were
      restoreOrder(before) {
        const lists = listsRef.current;
        const id = before.order.id;
        const now = { order: lists.orders.find((o) => o.id === id) || before.order, payments: lists.payments.filter((p) => p.orderId === id) };
        return run(
          (l) => ({
            ...l,
            orders: l.orders.map((o) => (o.id === id ? before.order : o)),
            payments: [...l.payments.filter((p) => p.orderId !== id), ...before.payments].sort((a, b) => a.id - b.id),
          }),
          () => sendOrderChanges(now, before)
        );
      },

      // remove an order together with its payments (cannot be undone)
      deleteOrderCompletely(id) {
        return run(
          (l) => ({ ...l, orders: l.orders.filter((o) => o.id !== id), payments: l.payments.filter((p) => p.orderId !== id) }),
          () => api.deleteOrder(id)
        );
      },

      // ACCOUNTS (saved in the database). Each answers true when the server accepted it.
      setUserActive: (id, active) => saveUser(() => api.setUserActive(id, active)),
      // role: 'customer' | 'staff' | 'admin' (moves the account between Customers and Team)
      // confirmEmail = the person's email, typed by the admin (needed for 'staff' and 'admin')
      setUserRole: (id, role, confirmEmail) => saveUser(() => api.setUserRole(id, role, confirmEmail)),
      deleteUser: (id) => saveUser(() => api.deleteUser(id)),
      resetPassword: (id, password) => saveUser(() => api.resetUserPassword(id, password)),
      reloadUsers: loadUsers,

      addPriceHistory(entry) {
        updateMock((m) => ({ ...m, priceHistory: [entry, ...(m.priceHistory || [])] }));
      },

      removePriceHistory(at) {
        updateMock((m) => ({ ...m, priceHistory: (m.priceHistory || []).filter((e) => e.at !== at) }));
      },
    };
  }, [run, listsRef, saveUser, loadUsers, sendChat]);

  const addresses = useMemo(() => addressesFromOrders(server.orders), [server.orders]);
  const data = { ...mock, orders: server.orders, designs: server.designs, payments: server.payments, addresses };

  const value = {
    ...data,
    ...actions,
    team: users.team,
    customers: users.customers,
    roleChanges: users.roleChanges, // the newest role changes: { id, name, email, from, to, by, at }
    usersStatus: users.status, // 'loading' | 'ready' | 'error'
    usersError: users.error,
    priceHistory: mock.priceHistory || [],
    unpaidCount: unpaidOrders(data).length,
    getThread: chat.getThread,
  };
  return (
    <DataGate server={server}>
      <AdminDataContext.Provider value={value}>{children}</AdminDataContext.Provider>
    </DataGate>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAdminData() {
  return useContext(AdminDataContext);
}
