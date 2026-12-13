import StatCard from '../../components/StatCard';
import { useNavigate } from 'react-router-dom';
import Badge from '../../components/Badge';
import PageHeader from '../../components/PageHeader';
import BarChart from '../../components/charts/BarChart';
import DonutChart from '../../components/charts/DonutChart';
import { customerName, useStaffData } from '../../context/StaffDataContext';
import { GARMENT_NAMES, ORDER_STATUSES } from '../../data/catalog';
import { formatPeso } from '../../utils/format';
import { orderName, paidAmount } from '../../utils/orders';
import useStaffActions from './useStaffActions';

// Color of each order status in the chart
function statusColor(status) {
  if (status === 'completed') return 'var(--ok-text)';
  if (status === 'cancelled') return 'var(--bad-text)';
  if (status === 'placed') return 'var(--warn-text)';
  return 'var(--primary-dark)';
}

export default function Dashboard() {
  const data = useStaffData();
  const navigate = useNavigate();
  const { askStatus } = useStaffActions();

  const live = data.orders.filter((o) => o.status !== 'cancelled');
  const activeOrders = data.orders.filter((o) => ['placed', 'in production', 'shipped'].includes(o.status));
  const designsToReview = data.designs.filter((d) => d.status === 'pending').length;
  const paymentsToConfirm = data.payments.filter((p) => p.status === 'verifying').length;
  const collected = live.reduce((sum, o) => sum + paidAmount(data.payments, o.id), 0);
  const outstanding = live.reduce((sum, o) => sum + o.total - paidAmount(data.payments, o.id), 0);

  const statusItems = ORDER_STATUSES.map((status) => ({ label: status, value: data.orders.filter((o) => o.status === status).length, color: statusColor(status) }));
  const moneyItems = [
    { label: 'Collected', value: collected, text: formatPeso(collected), color: '#e68aa5' },
    { label: 'Still to collect', value: outstanding, text: formatPeso(outstanding), color: '#8b5e3c' },
  ];
  const garmentItems = Object.keys(GARMENT_NAMES).map((id) => {
    const pieces = live.filter((o) => o.garmentId === Number(id)).reduce((sum, o) => sum + o.quantity, 0);
    return { label: GARMENT_NAMES[id], value: pieces, text: pieces + ' pcs', color: 'var(--primary-dark)' };
  });

  return (
    <>
      <PageHeader title="Dashboard" />
      <div className="stack">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(180px, 100%),1fr))', gap: '1rem' }}>
          <StatCard value={activeOrders.length} icon="orders" label="Active orders" />
          <StatCard value={designsToReview} icon="palette" label="Designs to review" />
          <StatCard value={paymentsToConfirm} icon="payment" label="Payments to confirm" />
          <StatCard value={data.waitingCount} icon="message" label="Customers waiting for a reply" />
          <StatCard value={formatPeso(outstanding)} icon="balance" label="Balance still to collect" />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(280px, 100%),1fr))', gap: '1rem' }}>
          <BarChart title="Orders by status" items={statusItems} />
          <DonutChart title="Payments" items={moneyItems} />
          <BarChart title="Pieces ordered by garment" items={garmentItems} />
        </div>

        <div className="card">
          <h2>Orders to work on</h2>
          {activeOrders.length === 0 && (
            <p className="mute" style={{ marginTop: '.7rem' }}>
              Nothing in progress.
            </p>
          )}
          {activeOrders.map((o) => (
            <div className="row" key={o.id} style={{ padding: '.6rem 0', borderTop: '1px solid var(--border)', marginTop: '.6rem' }}>
              <span>
                <b>#{o.id}</b> · {orderName(o)} · {customerName(data, o)}
              </span>
              <span className="acts">
                <Badge status={o.status} />
                <button className="btn s" onClick={() => navigate('/staff/orders/' + o.id)}>
                  Details
                </button>
                <button className="btn ghost s" onClick={() => askStatus(o)}>
                  Update status
                </button>
              </span>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
