import { useSearchParams } from 'react-router-dom';
import ChoiceButtons from '../../components/ChoiceButtons';
import PageHeader from '../../components/PageHeader';
import SettingsGate from '../../components/SettingsGate';
import StatCard from '../../components/StatCard';
import ViewTabs from '../../components/ViewTabs';
import ColumnChart from '../../components/charts/ColumnChart';
import { useAdminData } from '../../context/AdminDataContext';
import { useAdminSettings } from '../../context/AdminSettingsContext';
import { useToast } from '../../context/ToastContext';
import '../../styles/adminprint.css';
import { downloadCsv } from '../../utils/csv';
import { METRICS, PERIODS, garmentRows, salesRows } from '../../utils/admin';
import { formatPeso } from '../../utils/format';
import GarmentsContent from './Garments';

// A row with equal columns (used like a table)
function GridRow({ cells, header }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr 1fr 1fr', gap: '.6rem', padding: '.6rem 0', borderTop: header ? 0 : '1px solid var(--border)', color: header ? 'var(--text-soft)' : undefined, fontSize: header ? '13px' : undefined, fontWeight: header ? 600 : undefined }}>
      {cells.map((cell, i) => (
        <span key={i} style={i > 0 ? { textAlign: 'right' } : undefined}>
          {cell}
        </span>
      ))}
    </div>
  );
}

function SalesContent() {
  const data = useAdminData();
  const { costs } = useAdminSettings();
  const toast = useToast();

  // the choices are kept in the address (?period=weekly&metric=profit)
  const [params, setParams] = useSearchParams();
  const period = PERIODS.some((p) => p.id === params.get('period')) ? params.get('period') : 'monthly';
  const metric = METRICS.some((m) => m.id === params.get('metric')) ? params.get('metric') : 'orders';
  const view = params.get('view') === 'garments' ? 'garments' : 'time'; // "By garment" is the second view
  const setView = (id) => {
    const next = new URLSearchParams(params);
    if (id === 'time') next.delete('view');
    else next.set('view', id);
    setParams(next, { replace: true });
  };
  const choose = (key, value) => {
    const next = new URLSearchParams(params);
    next.set(key, value);
    setParams(next, { replace: true });
  };

  const rows = salesRows(data.orders, costs, period);
  const total = rows.reduce((t, r) => ({ orders: t.orders + r.orders, revenue: t.revenue + r.revenue, profit: t.profit + r.profit }), { orders: 0, revenue: 0, profit: 0 });
  const periodInfo = PERIODS.find((p) => p.id === period);
  const metricInfo = METRICS.find((m) => m.id === metric);

  const garments = garmentRows(data.orders, costs);
  const garmentPieces = garments.reduce((sum, g) => sum + g.pieces, 0);
  const nothingToDownload = view === 'garments' ? garmentPieces === 0 : total.orders === 0;

  // Download the table you are looking at as a spreadsheet file (plain numbers, so sums work in Excel)
  function download() {
    const day = new Date().toISOString().slice(0, 10);
    if (view === 'garments') {
      const file = 'sales-by-garment-' + day + '.csv';
      downloadCsv(file, [['Garment', 'Orders', 'Pieces', 'Revenue (PHP)', 'Estimated profit (PHP)'], ...garments.map((g) => [g.name, g.orders, g.pieces, g.revenue, g.profit])]);
      toast('Downloaded ' + file + '.');
      return;
    }
    const file = 'sales-' + period + '-' + day + '.csv';
    downloadCsv(file, [['Period', 'Orders', 'Revenue (PHP)', 'Estimated profit (PHP)'], ...rows.map((r) => [r.label, r.orders, r.revenue, r.profit]), ['Total', total.orders, total.revenue, total.profit]]);
    toast('Downloaded ' + file + '.');
  }

  return (
    <>
      <PageHeader
        title="Sales"
        cta={
          <div className="acts no-print">
            <button className="btn ghost" onClick={() => window.print()}>
              Print
            </button>
            <button className="btn" onClick={download} disabled={nothingToDownload} title={nothingToDownload ? 'There is nothing to download here' : undefined}>
              Download CSV
            </button>
          </div>
        }
      />
      <div className="stack">
        <div className="no-print">
          <ViewTabs
            label="Sales views"
            tabs={[
              { id: 'time', label: 'Over time' },
              { id: 'garments', label: 'By garment' },
            ]}
            current={view}
            onChange={setView}
          />
        </div>

        {view === 'garments' ? (
          <GarmentsContent />
        ) : (
          <>
        <div className="card no-print">
          <label style={{ marginTop: 0 }}>Report period</label>
          <ChoiceButtons choices={PERIODS} current={period} onChange={(id) => choose('period', id)} columns={4} />
          <label>Show on the chart</label>
          <ChoiceButtons choices={METRICS} current={metric} onChange={(id) => choose('metric', id)} columns={3} />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(190px, 100%),1fr))', gap: '1rem' }}>
          <StatCard value={total.orders} icon="orders" label="Orders" hint={periodInfo.text} />
          <StatCard value={formatPeso(total.revenue)} icon="payment" label="Revenue" hint={periodInfo.text} />
          <StatCard value={formatPeso(total.profit)} icon="profit" label="Estimated profit" hint={periodInfo.text} />
        </div>

        {total.orders === 0 ? (
          <div className="card empty">
            <b>No orders in this period</b>
            Try a longer period, such as Monthly or Yearly.
          </div>
        ) : (
          <>
            <div className="card">
              <h2>
                {metricInfo.name} · {periodInfo.name.toLowerCase()}
              </h2>
              <div role="img" aria-label={metricInfo.name + ' ' + periodInfo.name.toLowerCase() + ' chart, details in the table below'}>
                <ColumnChart rows={rows} metric={metric} />
              </div>
            </div>

            <div className="card">
              <h3 style={{ marginBottom: '.5rem' }}>Details</h3>
              {/* on a phone the table slides sideways instead of squeezing the numbers */}
              <div className="scroll-x">
                <div>
                  <GridRow header cells={['Period', 'Orders', 'Revenue', 'Profit']} />
                  {rows.map((r) => (
                    <GridRow key={r.label} cells={[r.label, r.orders, formatPeso(r.revenue), formatPeso(r.profit)]} />
                  ))}
                  <GridRow cells={[<b key="t">Total</b>, <b key="o">{total.orders}</b>, <b key="r">{formatPeso(total.revenue)}</b>, <b key="p">{formatPeso(total.profit)}</b>]} />
                </div>
              </div>
              <p className="note">Cancelled orders are not counted. Profit is an estimate: order total minus garment, printing and courier costs. You can change the costs under Pricing, on the “Our costs” tab.</p>
            </div>
          </>
        )}
          </>
        )}
      </div>
    </>
  );
}

export default function Sales() {
  return (
    <SettingsGate title="Sales">
      <SalesContent />
    </SettingsGate>
  );
}
