import Icon from '../../components/Icon';
import { useNavigate } from 'react-router-dom';
import Badge from '../../components/Badge';
import PageHeader from '../../components/PageHeader';
import { GARMENT_NAMES } from '../../data/catalog';
import { useCustomerData } from '../../context/CustomerDataContext';
import { formatPeso } from '../../utils/format';
import { orderName } from '../../utils/orders';
import useOrderActions from './useOrderActions';

export default function Orders() {
  const data = useCustomerData();
  const navigate = useNavigate();
  const { askCancel } = useOrderActions();

  return (
    <>
      <PageHeader
        title="My orders"
        cta={
          <button className="btn" onClick={() => navigate('/customer/new')}>
            <Icon name="plus" /> New order
          </button>
        }
      />
      {data.orders.length === 0 ? (
        <div className="card empty">
          <b>No orders yet</b>
          Start your first order in 4 easy steps.
        </div>
      ) : (
        <div className="stack">
          {data.orders.map((o) => (
            <div className="card" key={o.id}>
              <div className="row">
                <div>
                  <b>
                    Order #{o.id} · {orderName(o)}
                  </b>
                  <div className="mute sm">
                    {o.date} · {GARMENT_NAMES[o.garmentId]}, {o.color} · {formatPeso(o.total)}
                  </div>
                </div>
                <div className="acts">
                  <Badge status={o.status} />
                  <button className="btn ghost s" onClick={() => navigate('/customer/orders/' + o.id)}>
                    Track
                  </button>
                  <button className="btn ghost s" onClick={() => navigate('/customer/messages/' + o.id)}>
                    Message
                  </button>
                  {o.status === 'placed' && (
                    <button className="btn danger s" onClick={() => askCancel(o)}>
                      Cancel order
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
