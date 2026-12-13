// Switch between two or more views of the same page. tabs = [{ id, label }]
export default function ViewTabs({ tabs, current, onChange, label }) {
  return (
    <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap' }} role="group" aria-label={label}>
      {tabs.map((t) => (
        <button key={t.id} type="button" className={current === t.id ? 'btn' : 'btn ghost'} aria-pressed={current === t.id} onClick={() => onChange(t.id)}>
          {t.label}
        </button>
      ))}
    </div>
  );
}
