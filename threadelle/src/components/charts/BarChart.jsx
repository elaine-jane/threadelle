
// Horizontal bars. items = [{ label, value, text, color }]
export default function BarChart({ title, items }) {
  const max = Math.max(1, ...items.map((item) => item.value)); // the longest bar fills the width
  return (
    <div className="card">
      <h3>{title}</h3>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '.8rem', marginTop: '1rem' }}>
        {items.map((item) => (
          <div key={item.label}>
            <div className="row" style={{ gap: '.5rem' }}>
              <span className="sm" style={{ textTransform: 'capitalize' }}>
                {item.label}
              </span>
              <b className="sm">{item.text || item.value}</b>
            </div>
            <div style={{ background: 'var(--tint)', borderRadius: '99px', height: '10px', marginTop: '.25rem' }}>
              <div style={{ width: Math.round((item.value / max) * 100) + '%', height: '100%', borderRadius: '99px', background: item.color }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

