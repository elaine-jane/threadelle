import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as api from '../services/api';
import { useToast } from '../context/ToastContext';

// Chat messages from the database, shared by the customer, staff and admin dashboards.
// Checks for new messages every 5 seconds, so a reply from the other side shows up by itself.
//
// Each message in a thread: { id, from, text, at, unread, senderName }
//   from: 'me' = written by the customer, 'shop' = written by staff or an admin
//   (the pages already use these two words, so the server's 'customer' is renamed to 'me')
export default function useMessages() {
  const toast = useToast();
  const [messages, setMessages] = useState([]);
  const busy = useRef(false);

  const refresh = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const result = await api.getMessages();
      setMessages(result.messages.map((m) => ({ ...m, from: m.from === 'customer' ? 'me' : 'shop' })));
    } catch {
      // keep showing what we have; the next check tries again
    } finally {
      busy.current = false;
    }
  }, []);

  useEffect(() => {
    const first = setTimeout(refresh, 0);
    const timer = setInterval(refresh, 5000);
    const onVisible = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refresh]);

  // messages grouped by order: { [orderId]: [...] }
  const chats = useMemo(() => {
    const byOrder = {};
    for (const m of messages) (byOrder[m.orderId] = byOrder[m.orderId] || []).push(m);
    return byOrder;
  }, [messages]);

  // Send a message. Answers true when it was saved.
  const send = useCallback(
    async (orderId, text) => {
      try {
        await api.sendMessage(orderId, text);
        await refresh();
        return true;
      } catch (e) {
        toast(e.message, 'error');
        return false;
      }
    },
    [refresh, toast]
  );

  // The customer opened a chat: the shop's messages there count as read
  const markRead = useCallback(
    async (orderId) => {
      if (!(chats[orderId] || []).some((m) => m.unread)) return; // nothing to change
      setMessages((list) => list.map((m) => (m.orderId === orderId ? { ...m, unread: false } : m)));
      try {
        await api.markMessagesRead(orderId);
      } catch {
        // not important: it is marked again next time the chat is opened
      }
    },
    [chats]
  );

  const getThread = useCallback((orderId) => chats[orderId] || [], [chats]);

  return { chats, getThread, send, markRead, refresh };
}
