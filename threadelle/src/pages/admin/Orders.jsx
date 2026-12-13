import { DueBadge } from '../../components/StatusBadges';
import { useLocation, useNavigate } from 'react-router-dom';
import Badge from '../../components/Badge';
import OrderFilterBar from '../../components/OrderFilterBar';
import PageHeader from '../../components/PageHeader';
import { useAdminData } from '../../context/AdminDataContext';
import { useAdminSettings } from '../../context/AdminSettingsContext';
import { useToast } from '../../context/ToastContext';
import { GARMENT_NAMES, METHOD_NAMES } from '../../data/catalog';
import useOrderFilters from '../../hooks/useOrderFilters';
import { customerNameOf, orderProfit } from '../../utils/admin';
import { downloadCsv } from '../../utils/csv';
import { dueStatus } from '../../utils/due';
import { findById, formatPeso } from '../../utils/format';
import { orderName, paidAmount } from '../../utils/orders';

// Every order in the shop. Open one to see everything and fix mistakes.
export default function Orders() {
  const data = useAdminData();
  const settings = useAdminSettings();
  const navigate = useNavigate();
  const location = useLocation();
  const filters = useOrderFilters(data);
  const toast = useToast();
  const ready = settings.status === 'ready';

  // Download the orders that are showing right now (the search and filters apply)
  function download() {
    const file = 'orders-' + new Date().toISOString().slice(0, 10) + '.csv';
    const titles = ['Order', 'Date', 'Customer', 'Garment', 'Pieces', 'Printing', 'Delivery', 'Status', 'Due', 'Total (PHP)', 'Paid (PHP)', 'Balance (PHP)'];
    if (ready) titles.push('Estimated profit (PHP)');
    const lines = filters.shown.map((o) => {
      const paid = paidAmount(data.payments, o.id);
      const line = [o.id, o.date, customerNameOf(data, o), GARMENT_NAMES[o.garmentId], o.quantity, METHOD_NAMES[o.methodId], o.delivery, o.status, o.due, o.total, paid, o.total - paid];
      if (ready) line.push(o.status === 'cancelled' ? 0 : orderProfit(o, settings.costs));
      return line;
    });
    downloadCsv(file, [titles, ...lines]);
    toast('Downloaded ' + lines.length + ' order' + (lines.length === 1 ? '' : 's') + ' in ' + file + '.');
  }

  return (
    <>
      <PageHeader
        title="Orders"
        cta={
          <button className="btn" onClick={download} disabled={filters.shown.length === 0}>
            Download CSV
          </button>
        }
      />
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
            const paid = paidAmount(data.payments, o.id);
            // profit needs the costs from the database, so it only shows when they have loaded
            const profit = settings.status === 'ready' && o.status !== 'cancelled' ? ' · Est. profit ' + formatPeso(orderProfit(o, settings.costs)) : '';
            return (
              <div className="card" key={o.id}>
                <div className="row">
                  <div>
                    <b>
                      Order #{o.id} · {orderName(o)}, {o.color}
                    </b>
                    <div className="mute sm">
                      {o.date} · {customerNameOf(data, o)} · {formatPeso(o.total)} (paid {formatPeso(paid)}){profit}
                    </div>
                    <div className="mute sm">
                      {findById(data.designs, o.designId).name || 'No design'} · {METHOD_NAMES[o.methodId] || ''} · {o.delivery === 'pickup' ? 'Pick up' : 'Courier'} · due {o.due}
                    </div>
                  </div>
                  <div className="acts">
                    <DueBadge due={due} />
                    <Badge status={o.status} />
                    <button className="btn s" onClick={() => navigate('/admin/orders/' + o.id, { state: { from: location.search } })}>
                      Details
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
