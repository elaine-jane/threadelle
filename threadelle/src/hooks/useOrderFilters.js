import { useSearchParams } from 'react-router-dom';
import { GARMENT_NAMES, METHOD_NAMES } from '../data/catalog';
import { customerNameOf } from '../utils/admin';
import { dueStatus } from '../utils/due';
import { findById } from '../utils/format';
import { paidAmount } from '../utils/orders';

// The filter buttons. The first group is by status, the second group needs attention.
export const VIEWS = [
  { id: 'all', label: 'All' },
  { id: 'placed', label: 'Placed' },
  { id: 'in production', label: 'In production' },
  { id: 'shipped', label: 'Shipped' },
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled' },
];
export const ATTENTION = [
  { id: 'overdue', label: 'Overdue', icon: 'alert' },
  { id: 'soon', label: 'Due soon' },
];
export const SORTS = [
  { id: 'due', label: 'Due date (soonest first)' },
  { id: 'newest', label: 'Newest first' },
  { id: 'oldest', label: 'Oldest first' },
  { id: 'total', label: 'Highest total' },
  { id: 'balance', label: 'Most unpaid' },
];

function matchesView(order, view) {
  if (view === 'all') return true;
  if (view === 'overdue' || view === 'soon') {
    const due = dueStatus(order);
    if (!due) return false;
    return view === 'overdue' ? due.kind === 'overdue' : due.kind !== 'overdue'; // soon = today or in the next 3 days
  }
  return order.status === view;
}

const isActive = (o) => ['placed', 'in production', 'shipped'].includes(o.status);

// Search, status filter and sorting for a list of orders.
// The choices live in the address (?status=...&q=...&sort=...), so they are still
// there when you come back from an order's details.
// data must have: orders, payments, designs, addresses
export default function useOrderFilters(data) {
  const [params, setParams] = useSearchParams();
  const view = [...VIEWS, ...ATTENTION].some((v) => v.id === params.get('status')) ? params.get('status') : 'all';
  const sort = SORTS.some((s) => s.id === params.get('sort')) ? params.get('sort') : 'due';
  const query = params.get('q') || '';

  function setParam(key, value, defaultValue) {
    const next = new URLSearchParams(params);
    if (!value || value === defaultValue) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  }

  function clearFilters() {
    setParams({}, { replace: true });
  }

  const paid = (o) => paidAmount(data.payments, o.id);
  const text = query.trim().toLowerCase().replace(/^#/, '');

  // 1. search, 2. count for each button, 3. the chosen filter, 4. sorting
  const searched = data.orders.filter((o) => {
    if (!text) return true;
    const words = [o.id, customerNameOf(data, o), GARMENT_NAMES[o.garmentId], findById(data.designs, o.designId).name, METHOD_NAMES[o.methodId], o.color, o.status].join(' ').toLowerCase();
    return words.includes(text);
  });
  const counts = Object.fromEntries([...VIEWS, ...ATTENTION].map((v) => [v.id, searched.filter((o) => matchesView(o, v.id)).length]));

  const sorters = {
    due: (a, b) => (isActive(b) - isActive(a)) || a.due.localeCompare(b.due) || a.id - b.id, // orders being worked on first
    newest: (a, b) => b.id - a.id,
    oldest: (a, b) => a.id - b.id,
    total: (a, b) => b.total - a.total,
    balance: (a, b) => b.total - paid(b) - (a.total - paid(a)),
  };
  const shown = searched.filter((o) => matchesView(o, view)).sort(sorters[sort]);

  return { view, sort, query, setParam, clearFilters, counts, shown, filtering: view !== 'all' || query !== '', total: data.orders.length };
}
