// A big clickable choice box. "selected" shows which one is chosen.
export default function OptionButton({ selected, onClick, children, className = 'opt', ...rest }) {
  return (
    <button type="button" className={className} aria-pressed={selected} onClick={onClick} {...rest}>
      {children}
    </button>
  );
}
