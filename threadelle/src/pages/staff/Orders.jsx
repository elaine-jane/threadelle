import { DueBadge } from '../../components/StatusBadges';
import { useLocation, useNavigate } from 'react-router-dom';
import Badge from '../../components/Badge';
import OrderFilterBar from '../../components/OrderFilterBar';
import PageHeader from '../../components/PageHeader';
import { customerName, useStaffData } from '../../context/StaffDataContext';
import { METHOD_NAMES } from '../../data/catalog';
import useOrderFilters from '../../hooks/useOrderFilters';
import { dueStatus } from '../../utils/due';
import { findById, formatPeso } from '../../utils/format';
import { orderName, paidAmount } from '../../utils/orders';
import useStaffActions from './useStaffActions';

export default function Orders() {
  const data = useStaffData();
  const navigate = useNavigate();
  const location = useLocation();
  const { askStatus, askDeleteOrder } = useStaffActions();
  const filters = useOrderFilters(data);

  return (
    <>
      <PageHeader title="Orders" />
      {data.orders.length === 0 ? (
        <div className="card empty">
          <b>No orders yet</b>
          Orders from customers will show up here.
        </div>
      ) : (
        <div className="stack">
          <OrderFilterBar filters={filters} />

          {filters.shown.map((o) => {
            const due = dueStatus(o);
            return (
              <div className="card" key={o.id}>
                <div className="row">
                  <div>
                    <b>
                      Order #{o.id} · {orderName(o)}, {o.color}
                    </b>
                    <div className="mute sm">
                      {o.date} · {customerName(data, o)} · {formatPeso(o.total)} (paid {formatPeso(paidAmount(data.payments, o.id))})
                    </div>
                    <div className="mute sm">
                      {findById(data.designs, o.designId).name || 'No design'} · {o.location} · {METHOD_NAMES[o.methodId] || ''} · {o.delivery === 'pickup' ? 'Pick up' : 'Courier'} · due {o.due}
                    </div>
                  </div>
                  <div className="acts">
                    <DueBadge due={due} />
                    <Badge status={o.status} />
                    <button className="btn s" onClick={() => navigate('/staff/orders/' + o.id, { state: { from: location.search } })}>
                      Details
                    </button>
                    <button className="btn ghost s" onClick={() => askStatus(o)}>
                      Update status
                    </button>
                    <button className="btn ghost s" onClick={() => navigate('/staff/messages/' + o.id)}>
                      Message
                    </button>
                    <button className="btn danger s" onClick={() => askDeleteOrder(o)}>
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
