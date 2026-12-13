const STATUSES = ['placed', 'in production', 'shipped', 'completed'];

function labelsFor(order) {
  if (order.delivery === 'pickup') return ['Order placed', 'Printing', 'Ready for pickup', 'Picked up'];
  return ['Order placed', 'Printing', 'On the way', 'Delivered'];
}

// The 4 dots that show where an order is
export default function OrderTracker({ order }) {
  if (order.status === 'cancelled') return <p className="note bad">This order was cancelled.</p>;
  const position = STATUSES.indexOf(order.status);
  return (
    <ol className="steps">
      {labelsFor(order).map((label, i) => (
        <li key={label} className={(i <= position ? 'done' : '') + ' ' + (i === position ? 'now' : '')}>
          {label}
        </li>
      ))}
    </ol>
  );
}
