import Icon from './Icon';

// A big number with a label, a short hint and an icon (a name from Icon.jsx)
export default function StatCard({ value, label, hint, icon }) {
  return (
    <div className="card stat">
      {icon && (
        <span className="stat-icon">
          <Icon name={icon} size={20} />
        </span>
      )}
      <div style={{ font: "700 1.7rem 'Figtree',sans-serif" }}>{value}</div>
      <div style={{ fontWeight: 600 }}>{label}</div>
      {hint && <div className="mute sm">{hint}</div>}
    </div>
  );
}
