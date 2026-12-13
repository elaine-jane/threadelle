import Icon from '../../components/Icon';
import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import Badge from '../../components/Badge';
import PageHeader from '../../components/PageHeader';
import { customerName, useStaffData } from '../../context/StaffDataContext';
import { findById } from '../../utils/format';

export default function Chat() {
  const { id } = useParams();
  const orderId = Number(id);
  const data = useStaffData();
  const navigate = useNavigate();
  const [text, setText] = useState('');
  const box = useRef(null);

  const order = findById(data.orders, orderId);
  const thread = data.getThread(orderId);

  // always scroll to the newest message
  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [thread.length]);

  if (!order.id) return <Navigate to="/staff/messages" replace />;

  function send(e) {
    e.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    data.sendReply(orderId, clean);
    setText('');
  }

  return (
    <>
      <PageHeader title="Conversation" />
      <div className="stack">
        <button className="btn ghost s" style={{ alignSelf: 'flex-start' }} onClick={() => navigate('/staff/messages')}>
          <Icon name="back" /> All messages
        </button>
        <div className="card chat">
          <div className="chead">
            <b>
              Order #{order.id} · {customerName(data, order)}
            </b>{' '}
            <Badge status={order.status} />
          </div>

          <div id="msgs" ref={box} aria-live="polite">
            {thread.length === 0 && <p className="empty">No messages yet.</p>}
            {thread.map((m) => (
              <div className={'msg ' + (m.from === 'shop' ? 'me' : '')} key={m.id}>
                {m.text}
                <small>
                  {m.from === 'shop' ? m.senderName || 'Threadelle' : customerName(data, order)} · {new Date(m.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </small>
              </div>
            ))}
          </div>

          <form className="cform" onSubmit={send}>
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Type your reply" aria-label="Reply" autoComplete="off" />
            <button className="btn">Send</button>
          </form>
        </div>
      </div>
    </>
  );
}
