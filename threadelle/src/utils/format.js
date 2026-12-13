// Small helper functions used by many pages

// 250 -> ₱250
export function formatPeso(amount) {
  return '₱' + Number(amount).toLocaleString();
}

export function today() {
  return new Date().toISOString().slice(0, 10);
}

export function inDays(days) {
  return new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
}

// Find one item in a list by its id (returns {} if not found)
export function findById(list, id) {
  return list.find((item) => item.id == id) || {};
}

// The next free id for a list
export function nextId(list) {
  return list.reduce((max, item) => Math.max(max, item.id), 0) + 1;
}

export function addressToText(a) {
  return [a.street, a.barangay, a.city, a.province, a.zip].filter(Boolean).join(', ');
}

// Date -> "2026-11-11" (in the computer's own time zone)
export function dateKey(date) {
  const pad = (n) => (n < 10 ? '0' + n : String(n));
  return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
}

// "Maria Santos" -> "MS" (for the round avatars)
export const initialsOf = (name) => (name || '').split(' ').filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('');

// Two emails are the same account no matter the capital letters or spaces around them
export const sameEmail = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
