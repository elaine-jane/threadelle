import OptionButton from './OptionButton';

// A row of choice boxes (like tabs). choices = [{ id, name, text }]
export default function ChoiceButtons({ choices, current, onChange, columns }) {
  return (
    <div className="opts" style={{ gridTemplateColumns: 'repeat(' + columns + ',1fr)' }}>
      {choices.map((c) => (
        <OptionButton key={c.id} selected={current === c.id} onClick={() => onChange(c.id)}>
          <b>{c.name}</b>
          {c.text && <span className="mute sm">{c.text}</span>}
        </OptionButton>
      ))}
    </div>
  );
}
