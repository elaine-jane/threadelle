import { GARMENT_NAMES } from '../data/catalog';
import { dateKey } from './format';
import { paidAmount } from './orders';

// ----- dates for the daily / weekly / monthly / yearly reports -----
const pad = (n) => (n < 10 ? '0' + n : String(n));

function parseDate(text) {
  const [y, m, d] = String(text).split('-').map(Number);
  return new Date(y, m - 1, d);
}

// The Monday of the week a date is in
function mondayOf(date) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() - ((copy.getDay() + 6) % 7));
  return copy;
}

const shortDate = (date) => date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

export const PERIODS = [
  { id: 'daily', name: 'Daily', text: 'Last 14 days' },
  { id: 'weekly', name: 'Weekly', text: 'Last 8 weeks' },
  { id: 'monthly', name: 'Monthly', text: 'Last 12 months' },
  { id: 'yearly', name: 'Yearly', text: 'Last 5 years' },
];

export const METRICS = [
  { id: 'orders', name: 'Orders' },
  { id: 'revenue', name: 'Revenue' },
  { id: 'profit', name: 'Profit' },
];

// Which report bucket does an order date belong to?
function bucketKey(period, dateText) {
  const date = parseDate(dateText);
  if (period === 'daily') return dateKey(date);
  if (period === 'weekly') return dateKey(mondayOf(date));
  if (period === 'monthly') return date.getFullYear() + '-' + pad(date.getMonth() + 1);
  return String(date.getFullYear());
}

// The buckets to show, oldest first
function buildBuckets(period) {
  const now = new Date();
  const buckets = [];
  if (period === 'daily') {
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      buckets.push({ key: dateKey(d), label: shortDate(d) });
    }
  } else if (period === 'weekly') {
    for (let i = 7; i >= 0; i--) {
      const monday = mondayOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() - i * 7));
      buckets.push({ key: dateKey(monday), label: 'Week of ' + shortDate(monday) });
    }
  } else if (period === 'monthly') {
    for (let i = 11; i >= 0; i--) {
      const m = new Date(now.getFullYear(), now.getMonth() - i, 1);
      buckets.push({ key: m.getFullYear() + '-' + pad(m.getMonth() + 1), label: m.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }) });
    }
  } else {
    for (let i = 4; i >= 0; i--) {
      buckets.push({ key: String(now.getFullYear() - i), label: String(now.getFullYear() - i) });
    }
  }
  return buckets;
}

// ----- money -----

// Orders that still count (cancelled ones do not)
export const validOrders = (orders) => orders.filter((o) => o.status !== 'cancelled');

// Estimated cost of making one order
export function orderCost(order, costs) {
  const perPiece = (costs.garments[order.garmentId] || 0) + (costs.methods[order.methodId] || 0);
  return perPiece * order.quantity + (order.delivery === 'courier' ? costs.courier || 0 : 0);
}

export const orderProfit = (order, costs) => order.total - orderCost(order, costs);

// Totals for a list of orders
export function sumOrders(orders, costs) {
  const result = { orders: orders.length, revenue: 0, cost: 0, profit: 0, pieces: 0 };
  orders.forEach((o) => {
    result.revenue += o.total;
    result.cost += orderCost(o, costs);
    result.pieces += o.quantity;
  });
  result.profit = result.revenue - result.cost;
  return result;
}

// Sales for each bucket of the chosen period
export function salesRows(orders, costs, period) {
  const rows = {};
  const buckets = buildBuckets(period);
  buckets.forEach((b) => {
    rows[b.key] = { label: b.label, orders: 0, revenue: 0, profit: 0 };
  });
  validOrders(orders).forEach((o) => {
    const row = rows[bucketKey(period, o.date)];
    if (!row) return; // outside the range we show
    row.orders += 1;
    row.revenue += o.total;
    row.profit += orderProfit(o, costs);
  });
  return buckets.map((b) => rows[b.key]);
}

// Orders that still have a balance to pay
export function unpaidOrders(data) {
  const todayKey = dateKey(new Date());
  return validOrders(data.orders)
    .map((order) => {
      const paid = paidAmount(data.payments, order.id);
      return { order, paid, balance: order.total - paid, overdue: order.due < todayKey };
    })
    .filter((u) => u.balance > 0);
}

export function designCounts(designs) {
  const counts = { approved: 0, pending: 0, rejected: 0 };
  designs.forEach((d) => {
    if (counts[d.status] !== undefined) counts[d.status]++;
  });
  return counts;
}

export const metricText = (metric, value) => (metric === 'orders' ? String(value) : '₱' + Math.round(value).toLocaleString());

// The customer's name for an order (comes from the customer's account)
export function customerNameOf(data, order) {
  return order.customerName || 'Customer';
}

// The customer's name and phone for an order
export function customerContactOf(data, order) {
  return { name: order.customerName || 'Customer', phone: order.customerPhone || (order.address && order.address.phone) || '' };
}

// Where the cost of an order comes from
export function costBreakdown(order, costs) {
  const garment = (costs.garments[order.garmentId] || 0) * order.quantity;
  const printing = (costs.methods[order.methodId] || 0) * order.quantity;
  const courier = order.delivery === 'courier' ? costs.courier || 0 : 0;
  return { garment, printing, courier, total: garment + printing + courier };
}

// Orders, pieces, revenue and profit for each garment
export function garmentRows(orders, costs) {
  return Object.keys(GARMENT_NAMES).map((id) => ({
    id: Number(id),
    name: GARMENT_NAMES[id],
    ...sumOrders(validOrders(orders).filter((o) => o.garmentId === Number(id)), costs),
  }));
}
