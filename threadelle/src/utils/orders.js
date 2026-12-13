import { GARMENT_NAMES } from '../data/catalog';

// How much of an order has been paid
export function paidAmount(payments, orderId) {
  return payments.filter((p) => p.orderId === orderId && p.status === 'paid').reduce((sum, p) => sum + p.amount, 0);
}

// "T-shirt × 24"
export function orderName(order) {
  return (GARMENT_NAMES[order.garmentId] || 'Garment') + ' × ' + order.quantity;
}
