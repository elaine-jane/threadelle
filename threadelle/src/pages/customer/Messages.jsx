import { useNavigate } from 'react-router-dom';
import PageHeader from '../../components/PageHeader';
import { useCustomerData } from '../../context/CustomerDataContext';
import { talkingTo } from '../../utils/chat';
import { orderName } from '../../utils/orders';

export default function Messages() {
  const data = useCustomerData();
  const navigate = useNavigate();

  return (
    <>
      <PageHeader title="Messages" />
      <p className="mute" style={{ marginBottom: '1rem' }}>
        Chat privately with our team about any order. Only you and Threadelle staff can see these messages.
      </p>
      <div className="stack">
        {data.orders.map((o) => {
          const thread = data.getThread(o.id);
          const last = thread[thread.length - 1];
          const unread = thread.filter((m) => m.unread).length;
          return (
            <div className="card row" key={o.id}>
              <div>
                <b>
                  Order #{o.id} · {talkingTo(thread)}
                </b>
                <div className="sm">{orderName(o)}</div>
                <div className="mute sm">{last ? (last.from === 'me' ? 'You' : last.senderName || 'Threadelle') + ': ' + last.text.slice(0, 70) : 'No messages yet'}</div>
              </div>
              <div className="acts">
                {unread > 0 && <span className="badge b-bad">{unread} new</span>}
                <button className="btn ghost s" onClick={() => navigate('/customer/messages/' + o.id)}>
                  {thread.length ? 'Open chat' : 'Start chat'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
