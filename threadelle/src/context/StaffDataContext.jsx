import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import DataGate from '../components/DataGate';
import useMessages from '../hooks/useMessages';
import useServerData from '../hooks/useServerData';
import * as api from '../services/api';
import { loadMock, MOCK_KEY, saveMock } from '../services/mockStore';
import { dueStatus } from '../utils/due';
import { addressesFromOrders } from '../utils/serverData';

// eslint-disable-next-line react-refresh/only-export-components
export const StaffDataContext = createContext(null);

// Staff see and change the SAME database as the customer dashboard.
// Orders, designs, payments and messages all come from the server.
export function StaffDataProvider({ children }) {
  const server = useServerData();
  const chat = useMessages();
  const [mock, setMock] = useState(loadMock);
  const mockRef = useRef(mock);

  useEffect(() => {
    mockRef.current = mock;
    saveMock(mock);
  }, [mock]);

  // when a customer changes something in another tab, show it here too
  useEffect(() => {
    function onStorage(event) {
      if (event.key === MOCK_KEY) setMock(loadMock());
    }
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const { run } = server;

  const actions = useMemo(() => {
    const patchById = (list, id, patch) => list.map((item) => (item.id === id ? { ...item, ...patch } : item));

    return {
      setOrderStatus(id, status) {
        return run(
          (l) => ({ ...l, orders: patchById(l.orders, id, { status }) }),
          () => api.setOrderStatus(id, status, status === 'cancelled' ? 'Cancelled by staff' : '')
        );
      },

      // remove an order together with its payments (the database removes its messages too)
      deleteOrder(id) {
        return run(
          (l) => ({ ...l, orders: l.orders.filter((o) => o.id !== id), payments: l.payments.filter((p) => p.orderId !== id) }),
          () => api.deleteOrder(id)
        );
      },

      // patch = { status, note }
      setDesign(id, patch) {
        return run(
          (l) => ({ ...l, designs: patchById(l.designs, id, patch) }),
          () => api.reviewDesign(id, patch.status, patch.note || '')
        );
      },

      deleteDesign(id) {
        return run((l) => ({ ...l, designs: l.designs.filter((x) => x.id !== id) }), () => api.deleteDesign(id));
      },

      // ask the customer to pay an amount
      addPaymentRequest(orderId, amount) {
        return run(null, () => api.addPayment({ orderId, amount, method: '', status: 'pending' }));
      },

      // patch can hold: status, method, ref
      setPayment(id, patch) {
        return run(
          (l) => ({ ...l, payments: patchById(l.payments, id, patch) }),
          () => api.updatePayment(id, { status: patch.status, method: patch.method || '', ref: patch.ref || '' })
        );
      },

      deletePayment(id) {
        return run((l) => ({ ...l, payments: l.payments.filter((p) => p.id !== id) }), () => api.deletePayment(id));
      },

      // the customer sees this in Messages as a new reply
      sendReply: chat.send,
    };
  }, [run, chat.send]);

  const addresses = useMemo(() => addressesFromOrders(server.orders), [server.orders]);

  // how many conversations end with a message from the customer (waiting for a reply)
  const waitingCount = server.orders.filter((o) => {
    const thread = chat.chats[o.id] || [];
    return thread.length > 0 && thread[thread.length - 1].from === 'me';
  }).length;

  // orders that are already late
  const overdueCount = server.orders.filter((o) => {
    const due = dueStatus(o);
    return due && due.kind === 'overdue';
  }).length;

  const value = {
    ...mock,
    orders: server.orders, designs: server.designs, payments: server.payments, addresses,
    ...actions, waitingCount, overdueCount, getThread: chat.getThread,
  };
  return (
    <DataGate server={server}>
      <StaffDataContext.Provider value={value}>{children}</StaffDataContext.Provider>
    </DataGate>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useStaffData() {
  return useContext(StaffDataContext);
}

// The customer's name for an order (comes from the customer's account)
// eslint-disable-next-line react-refresh/only-export-components
export function customerName(data, order) {
  return order.customerName || 'Customer';
}

// The customer's name and phone for an order
// eslint-disable-next-line react-refresh/only-export-components
export function customerContact(data, order) {
  return { name: order.customerName || 'Customer', phone: order.customerPhone || (order.address && order.address.phone) || '' };
}
