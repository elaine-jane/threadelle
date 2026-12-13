import { useNavigate } from 'react-router-dom';
import PageHeader from '../../components/PageHeader';
import { customerName, useStaffData } from '../../context/StaffDataContext';

export default function Messages() {
  const data = useStaffData();
  const navigate = useNavigate();

  return (
    <>
      <PageHeader title="Messages" />
      <p className="mute" style={{ marginBottom: '1rem' }}>
        Reply to customers about their orders.
      </p>
      <div className="stack">
        {data.orders.map((o) => {
          const thread = data.getThread(o.id);
          const last = thread[thread.length - 1];
          const waiting = last && last.from === 'me';
          return (
            <div className="card row" key={o.id}>
              <div>
                <b>
                  Order #{o.id} · {customerName(data, o)}
                </b>
                <div className="mute sm">{last ? (last.from === 'me' ? 'Customer: ' : 'You: ') + last.text.slice(0, 70) : 'No messages yet'}</div>
              </div>
              <div className="acts">
                {waiting && <span className="badge b-bad">Needs reply</span>}
                <button className="btn ghost s" onClick={() => navigate('/staff/messages/' + o.id)}>
                  Open chat
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
