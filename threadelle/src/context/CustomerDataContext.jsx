import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import DataGate from '../components/DataGate';
import useMessages from '../hooks/useMessages';
import useServerData, { withUrls } from '../hooks/useServerData';
import * as api from '../services/api';
import { loadMock, MOCK_KEY, saveMock } from '../services/mockStore';
import { addressesFromOrders } from '../utils/serverData';
import { nextId } from '../utils/format';
import { useToast } from './ToastContext';

// eslint-disable-next-line react-refresh/only-export-components
export const CustomerDataContext = createContext(null);

// Holds the customer's designs, orders, payments, messages and saved payment methods.
// Orders, designs and payments come from the database (see hooks/useServerData.js).
// Messages come from the database too (see hooks/useMessages.js).
// Saved payment methods are still kept in this browser.
export function CustomerDataProvider({ children }) {
  const toast = useToast();
  const server = useServerData();
  const [mock, setMock] = useState(loadMock);
  const mockRef = useRef(mock);          // always the newest data, for use inside functions
  const activeChat = useRef(0);          // which chat is open right now
  const chat = useMessages();

  // keep the browser-only data, and follow changes made in another tab
  useEffect(() => {
    mockRef.current = mock;
    saveMock(mock);
  }, [mock]);
  useEffect(() => {
    function onStorage(event) {
      if (event.key === MOCK_KEY) setMock(loadMock());
    }
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const { run, refresh } = server;

  // functions are created once, so pages can use them in effects safely
  const actions = useMemo(() => {
    function updateMock(change) {
      const next = change(mockRef.current);
      mockRef.current = next;
      setMock(next);
    }

    return {
      // Upload a design file. Returns the new design (with its id and picture address).
      async uploadDesign(name, file) {
        const result = await api.uploadDesign(name, file);
        await refresh();
        return withUrls(result.design);
      },

      // Save a layout from the design editor. Throws an Error with a friendly message if the server says no.
      // Returns { id, copied, message }: copied = it was used by an order, so a new design was made.
      async saveLayout(layout) {
        const result = await api.saveLayout(layout);
        await refresh();
        return result;
      },

      deleteDesign(id) {
        return run((l) => ({ ...l, designs: l.designs.filter((d) => d.id !== id) }), () => api.deleteDesign(id));
      },

      // Place an order. Throws an Error (with a friendly message) if the server says no.
      // Returns the new order's id.
      async placeOrder(draft) {
        let designId = draft.designId;
        if (draft.newDesign) {
          const uploaded = await api.uploadDesign(draft.newDesign.name, draft.newDesign.file);
          designId = uploaded.design.id;
        }

        const payment = draft.cod
          ? { cod: true, method: draft.codLabel }
          : { firstAmount: draft.firstAmount, method: draft.record.method, status: draft.record.status, ref: draft.record.ref };

        const result = await api.createOrder({
          garmentId: draft.garmentId, methodId: draft.methodId, color: draft.color, sizes: draft.sizes,
          location: draft.location, placement: draft.placement, delivery: draft.delivery, designId,
          addressId: draft.delivery === 'courier' && !draft.newAddress ? draft.addressId : 0,
          address: draft.delivery === 'courier' ? draft.newAddress : null,
          payment,
        });

        if (draft.saveMethod) {
          updateMock((m) => ({ ...m, savedMethods: [...m.savedMethods, { id: nextId(m.savedMethods), ...draft.saveMethod }] }));
        }
        await refresh();
        return result.id;
      },

      cancelOrder(id, reason) {
        return run(
          (l) => ({
            ...l,
            orders: l.orders.map((o) => (o.id === id ? { ...o, status: 'cancelled', cancelReason: reason || null } : o)),
            payments: l.payments.filter((p) => !(p.orderId === id && p.status === 'pending')), // unpaid ones are removed
          }),
          () => api.setOrderStatus(id, 'cancelled', reason)
        );
      },

      // Pay an existing payment. Throws an Error if it did not work.
      async payPayment(id, record, saveMethod) {
        await api.payPayment(id, record);
        if (saveMethod) {
          updateMock((m) => ({ ...m, savedMethods: [...m.savedMethods, { id: nextId(m.savedMethods), ...saveMethod }] }));
        }
        await refresh();
      },

      addSavedMethod(method) {
        updateMock((m) => ({ ...m, savedMethods: [...m.savedMethods, { id: nextId(m.savedMethods), ...method }] }));
      },

      removeSavedMethod(id) {
        updateMock((m) => ({ ...m, savedMethods: m.savedMethods.filter((s) => s.id !== id) }));
      },

      markRead: chat.markRead,

      setActiveChat(orderId) {
        activeChat.current = orderId;
      },

      // the shop answers from the staff dashboard; their reply shows up here by itself
      sendMessage: chat.send,
    };
  }, [run, refresh, chat.markRead, chat.send]);

  const addresses = useMemo(() => addressesFromOrders(server.orders), [server.orders]);
  const unreadCount = Object.values(chat.chats).reduce((sum, thread) => sum + thread.filter((m) => m.unread).length, 0);

  // a new reply arrived while that chat is not open: show a small message
  const lastUnread = useRef(null);
  useEffect(() => {
    const unread = Object.values(chat.chats).flat().filter((m) => m.unread && m.orderId !== activeChat.current);
    const newest = unread.length ? unread[unread.length - 1].id : 0;
    if (lastUnread.current !== null && newest > lastUnread.current) toast('New reply on order #' + unread[unread.length - 1].orderId, 'info');
    lastUnread.current = Math.max(lastUnread.current || 0, newest);
  }, [chat.chats, toast]);
  const value = {
    ...mock,
    orders: server.orders, designs: server.designs, payments: server.payments, addresses,
    ...actions, unreadCount, getThread: chat.getThread,
  };

  return (
    <DataGate server={server}>
      <CustomerDataContext.Provider value={value}>{children}</CustomerDataContext.Provider>
    </DataGate>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCustomerData() {
  return useContext(CustomerDataContext);
}
