import Icon from '../../components/Icon';
import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import Badge from '../../components/Badge';
import PageHeader from '../../components/PageHeader';
import { useCustomerData } from '../../context/CustomerDataContext';
import { findById } from '../../utils/format';
import { talkingTo } from '../../utils/chat';
import { orderName } from '../../utils/orders';

const QUICK = ['Where is my order?', 'Can I change my address?', 'Can I change the design?'];

export default function Chat() {
  const { id } = useParams();
  const orderId = Number(id);
  const data = useCustomerData();
  const navigate = useNavigate();
  const { markRead, setActiveChat, sendMessage } = data;
  const [text, setText] = useState('');
  const box = useRef(null);

  const order = findById(data.orders, orderId);
  const thread = data.getThread(orderId);

  // while this chat is open, new replies count as read
  useEffect(() => {
    setActiveChat(orderId);
    markRead(orderId);
    return () => setActiveChat(0);
  }, [orderId, thread.length, markRead, setActiveChat]);

  // always scroll to the newest message
  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [thread.length]);

  if (!order.id) return <Navigate to="/customer/messages" replace />;

  function send(message) {
    const clean = message.trim();
    if (!clean) return;
    sendMessage(orderId, clean);
    setText('');
  }

  return (
    <>
      <PageHeader title="Conversation" />
      <div className="stack">
        <button className="btn ghost s" style={{ alignSelf: 'flex-start' }} onClick={() => navigate('/customer/messages')}>
          <Icon name="back" /> All messages
        </button>
        <div className="card chat">
          <div className="chead">
            <b>
              Order #{order.id} · {talkingTo(thread)}
            </b>{' '}
            <Badge status={order.status} />
            <div className="mute sm">
              {orderName(order)} · private chat with Threadelle staff
            </div>
          </div>

          <div id="msgs" ref={box} aria-live="polite">
            {thread.length === 0 && <p className="empty">No messages yet. Ask us anything about this order.</p>}
            {thread.map((m) => (
              <div className={'msg ' + (m.from === 'me' ? 'me' : '')} key={m.id}>
                {m.text}
                <small>
                  {m.from === 'me' ? 'You' : m.senderName || 'Threadelle'} · {new Date(m.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </small>
              </div>
            ))}
          </div>

          <div className="quick">
            {QUICK.map((q) => (
              <button key={q} className="btn ghost s" onClick={() => send(q)}>
                {q}
              </button>
            ))}
          </div>

          <form
            className="cform"
            onSubmit={(e) => {
              e.preventDefault();
              send(text);
            }}
          >
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Type your message" aria-label="Message" autoComplete="off" />
            <button className="btn">Send</button>
          </form>
        </div>
      </div>
    </>
  );
}
