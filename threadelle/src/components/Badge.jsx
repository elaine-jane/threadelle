// A small status label. The color depends on the status word.
function badgeClass(status) {
  if (['approved', 'completed', 'paid'].includes(status)) return 'b-ok';
  if (['pending', 'verifying', 'placed'].includes(status)) return 'b-warn';
  if (['rejected', 'cancelled'].includes(status)) return 'b-bad';
  if (status === 'in production') return 'b-pink';
  return '';
}

export default function Badge({ status, children }) {
  return <span className={'badge ' + badgeClass(status)}>{children || status}</span>;
}
