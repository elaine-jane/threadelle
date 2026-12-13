import Icon from '../../components/Icon';
import { useNavigate } from 'react-router-dom';
import PageHeader from '../../components/PageHeader';
import SettingsGate from '../../components/SettingsGate';
import StatCard from '../../components/StatCard';
import BarChart from '../../components/charts/BarChart';
import DonutChart from '../../components/charts/DonutChart';
import { useAdminData } from '../../context/AdminDataContext';
import { useAdminSettings } from '../../context/AdminSettingsContext';
import { GARMENT_NAMES, ORDER_STATUSES } from '../../data/catalog';
import { designCounts, sumOrders, unpaidOrders, validOrders } from '../../utils/admin';
import { dueStatus } from '../../utils/due';
import { formatPeso } from '../../utils/format';

// Colors of the charts (defined in admin.css)
const GARMENT_COLORS = ['var(--chart-plum)', 'var(--chart-blue)', 'var(--chart-teal)', 'var(--chart-gold)'];
function statusColor(status) {
  if (status === 'completed') return 'var(--chart-success)';
  if (status === 'cancelled') return 'var(--chart-danger)';
  if (status === 'placed') return 'var(--chart-warning)';
  return 'var(--primary-dark)';
}

// A line in the "Needs attention" list: a check when all is fine, a warning when something needs work
function AttentionRow({ ok, text, button }) {
  return (
    <div className="row" style={{ padding: '.6rem 0', borderTop: '1px solid var(--border)' }}>
      <span className="with-icon">
        <span className={ok ? 'dot-ok' : 'dot-warn'}>
          <Icon name={ok ? 'check' : 'alert'} />
        </span>
        {text}
      </span>
      {button}
    </div>
  );
}

function OverviewContent() {
  const data = useAdminData();
  const { costs } = useAdminSettings();
  const navigate = useNavigate();

  const live = validOrders(data.orders);
  const all = sumOrders(live, costs);
  const margin = all.revenue > 0 ? Math.round((all.profit / all.revenue) * 100) : 0;
  const unpaid = unpaidOrders(data);
  const outstanding = unpaid.reduce((sum, u) => sum + u.balance, 0);
  const overdue = unpaid.filter((u) => u.overdue).length;
  const designs = designCounts(data.designs);
  const inProduction = data.orders.filter((o) => o.status === 'in production').length;
  const lateOrders = data.orders.filter((o) => {
    const due = dueStatus(o);
    return due && due.kind === 'overdue';
  }).length;
  const verifying = data.payments.filter((p) => p.status === 'verifying').length;

  const garmentItems = Object.keys(GARMENT_NAMES).map((id, index) => {
    const t = sumOrders(live.filter((o) => o.garmentId === Number(id)), costs);
    return { label: GARMENT_NAMES[id], value: t.orders, text: t.orders + ' orders · ' + t.pieces + ' pcs', color: GARMENT_COLORS[index % GARMENT_COLORS.length] };
  });
  const statusItems = ORDER_STATUSES.map((status) => ({ label: status, value: data.orders.filter((o) => o.status === status).length, color: statusColor(status) }));
  const designItems = [
    { label: 'Approved', value: designs.approved, color: 'var(--chart-success)' },
    { label: 'Needs review', value: designs.pending, color: 'var(--chart-warning)' },
    { label: 'Rejected', value: designs.rejected, color: 'var(--chart-danger)' },
  ];

  return (
    <>
      <PageHeader title="Overview" />
      <div className="stack">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(190px, 100%),1fr))', gap: '1rem' }}>
          <StatCard value={all.orders} icon="orders" label="Orders" hint={inProduction + ' in production'} />
          <StatCard value={formatPeso(all.revenue)} icon="payment" label="Revenue" hint="Total value of all orders" />
          <StatCard value={formatPeso(all.profit)} icon="profit" label="Estimated profit" hint={margin + '% margin'} />
          <StatCard value={formatPeso(outstanding)} icon="balance" label="Unpaid balance" hint={unpaid.length + ' order(s) not fully paid'} />
          <StatCard value={designs.approved} icon="palette" label="Designs approved" hint={designs.pending + ' waiting for review'} />
        </div>

        <div className="card">
          <h2>Needs attention</h2>
          <AttentionRow
            ok={lateOrders === 0}
            text={lateOrders === 0 ? 'No overdue orders' : lateOrders + ' overdue order(s)'}
            button={
              lateOrders > 0 && (
                <button className="btn ghost s" onClick={() => navigate('/admin/orders?status=overdue')}>
                  View orders
                </button>
              )
            }
          />
          <AttentionRow
            ok={overdue === 0}
            text={overdue === 0 ? 'No overdue balances' : overdue + ' overdue balance(s)'}
            button={
              overdue > 0 && (
                <button className="btn ghost s" onClick={() => navigate('/admin/balances')}>
                  View balances
                </button>
              )
            }
          />
          <AttentionRow
            ok={designs.pending === 0}
            text={designs.pending === 0 ? 'No designs waiting for review' : designs.pending + ' design(s) waiting for staff review'}
            button={
              designs.pending > 0 && (
                <button className="btn ghost s" onClick={() => navigate('/admin/designs?filter=pending')}>
                  View designs
                </button>
              )
            }
          />
          <AttentionRow ok={verifying === 0} text={verifying === 0 ? 'No payments waiting' : verifying + ' payment(s) waiting for staff to confirm'} />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(290px, 100%),1fr))', gap: '1rem' }}>
          <BarChart title="Orders by garment" items={garmentItems} />
          <BarChart title="Orders by status" items={statusItems} />
          <DonutChart title="Designs approved" items={designItems} />
        </div>
      </div>
    </>
  );
}

export default function Overview() {
  return (
    <SettingsGate title="Overview">
      <OverviewContent />
    </SettingsGate>
  );
}
