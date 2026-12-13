// A donut chart. The first item is shown as a percent in the middle.
// items = [{ label, value, text, color }]
export default function DonutChart({ title, items }) {
  const total = items.reduce((sum, item) => sum + item.value, 0);
  if (total === 0) {
    return (
      <div className="card">
        <h3>{title}</h3>
        <p className="mute" style={{ marginTop: '.7rem' }}>
          Nothing to show yet.
        </p>
      </div>
    );
  }

  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const percent = Math.round((items[0].value / total) * 100);

  // each slice starts where the previous one ended
  const slices = items.map((item, i) => ({
    ...item,
    length: (item.value / total) * circumference,
    start: items.slice(0, i).reduce((sum, earlier) => sum + (earlier.value / total) * circumference, 0),
  }));

  return (
    <div className="card">
      <h3>{title}</h3>
      <div style={{ display: 'flex', gap: '1.2rem', alignItems: 'center', flexWrap: 'wrap', marginTop: '1rem' }}>
        <svg viewBox="0 0 120 120" width="130" height="130" role="img" aria-label={percent + ' percent ' + items[0].label}>
          {slices.map((slice) => (
            <circle key={slice.label} cx="60" cy="60" r={radius} fill="none" stroke={slice.color} strokeWidth="18" strokeDasharray={slice.length + ' ' + (circumference - slice.length)} strokeDashoffset={-slice.start} transform="rotate(-90 60 60)" />
          ))}
          <text x="60" y="65" textAnchor="middle" fontSize="18" fontWeight="700" fill="currentColor">
            {percent}%
          </text>
        </svg>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '.5rem' }}>
          {items.map((item) => (
            <div key={item.label} className="sm" style={{ display: 'flex', gap: '.5rem', alignItems: 'center' }}>
              <span style={{ width: '12px', height: '12px', borderRadius: '50%', background: item.color }} />
              {item.label}: <b>{item.text || item.value}</b>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
