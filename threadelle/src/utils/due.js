import { today } from './format';

// How many days until a date (negative = it is already late)
export function daysUntil(dateText) {
  const start = new Date(today() + 'T00:00:00');
  const due = new Date(dateText + 'T00:00:00');
  return Math.round((due - start) / 86400000);
}

// Is an order late or due soon? Only orders still being worked on count.
// Returns { days, kind: 'overdue' | 'today' | 'soon', text } or null when there is nothing to warn about.
export function dueStatus(order) {
  if (!['placed', 'in production', 'shipped'].includes(order.status)) return null;
  const days = daysUntil(order.due);
  if (days < 0) return { days, kind: 'overdue', text: 'Overdue by ' + -days + ' day' + (days === -1 ? '' : 's') };
  if (days === 0) return { days, kind: 'today', text: 'Due today' };
  if (days <= 3) return { days, kind: 'soon', text: 'Due in ' + days + ' day' + (days === 1 ? '' : 's') };
  return null;
}
