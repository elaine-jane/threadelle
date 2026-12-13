import { metricText } from '../../utils/admin';

// Vertical bars for the sales report. rows = [{ label, orders, revenue, profit }]
export default function ColumnChart({ rows, metric }) {
  const max = Math.max(0, ...rows.map((r) => r[metric]));

  return (
    <div style={{ overflowX: 'auto' }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: '.5rem', minWidth: rows.length * 66 + 'px', paddingTop: '.5rem' }}>
        {rows.map((r) => {
          const value = r[metric];
          const height = Math.max(3, max > 0 ? Math.round((Math.max(value, 0) / max) * 160) : 0);
          let color = 'var(--primary-dark)';
          if (value === 0) color = 'var(--border)';
          if (value < 0) color = 'var(--chart-danger)';
          return (
            <div key={r.label} style={{ flex: 1, minWidth: '58px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '.3rem' }}>
              <span className="sm">
                <b>{metricText(metric, value)}</b>
              </span>
              <div style={{ width: '70%', maxWidth: '46px', height: height + 'px', background: color, borderRadius: '6px 6px 0 0' }} />
              <span className="mute sm" style={{ textAlign: 'center' }}>
                {r.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
