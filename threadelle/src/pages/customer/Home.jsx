import Icon from '../../components/Icon';
import { useNavigate } from 'react-router-dom';
import OrderTracker from '../../components/OrderTracker';
import PageHeader from '../../components/PageHeader';
import { useCustomerData } from '../../context/CustomerDataContext';
import { formatPeso } from '../../utils/format';
import { orderName, paidAmount } from '../../utils/orders';

export default function Home() {
  const data = useCustomerData();
  const navigate = useNavigate();

  // every order still on its way (completed = delivered or picked up, so those are left out)
  const active = data.orders.filter((o) => o.status !== 'completed' && o.status !== 'cancelled');
  const balanceDue = data.orders.filter((o) => o.status !== 'cancelled').reduce((sum, o) => sum + o.total - paidAmount(data.payments, o.id), 0);
  const startNew = () => navigate('/customer/new');

  return (
    <>
      <PageHeader title="Home" />
      <div className="stack">
        <div className="card hero">
          <div>
            <h2>Print your own shirts in 4 easy steps</h2>
            <p>Choose a garment, add your artwork, pick delivery, and pay. No account juggling.</p>
          </div>
          <button className="btn" onClick={startNew}>
            Start a new order
          </button>
        </div>

        <div className="card how">
          {[
            ['tshirt', '1. Garment', 'Type, colour, sizes'],
            ['palette', '2. Design', 'Upload or reuse a file'],
            ['truck', '3. Delivery', 'Courier or pickup'],
            ['card', '4. Payment', 'Deposit or in full'],
          ].map(([icon, title, text]) => (
            <div key={title}>
              <i>
                <Icon name={icon} size={20} />
              </i>
              <span>
                <b>{title}</b>
                <br />
                <span className="mute sm">{text}</span>
              </span>
            </div>
          ))}
        </div>

        {active.length > 0 ? (
          active.map((o) => (
            <div className="card" key={o.id}>
              <div className="row">
                <div>
                  <h2>
                    Order #{o.id} · {o.status}
                  </h2>
                  <p className="mute">
                    {orderName(o)} · due {o.due}
                  </p>
                </div>
                <button className="btn ghost" onClick={() => navigate('/customer/orders/' + o.id)}>
                  Track order
                </button>
              </div>
              <OrderTracker order={o} />
            </div>
          ))
        ) : (
          <div className="card empty">
            <b>No orders in progress</b>
            Your active orders will be tracked here.
          </div>
        )}

        {balanceDue > 0 && (
          <div className="card row">
            <div>
              <b>Balance due: {formatPeso(balanceDue)}</b>
              <div className="mute sm">Pay before your order is delivered.</div>
            </div>
            <button className="btn ghost" onClick={() => navigate('/customer/payments')}>
              Go to payments
            </button>
          </div>
        )}
      </div>
    </>
  );
}
