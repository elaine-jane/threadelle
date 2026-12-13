import { addressToText } from './format';

// Delivery addresses the customer used before (the database keeps one per order).
// The same address written twice is shown once, using the newest id.
export function addressesFromOrders(orders) {
  const seen = new Map();
  [...orders].sort((a, b) => a.id - b.id).forEach((o) => {
    if (!o.address || !o.addressId) return;
    seen.set(addressToText(o.address).toLowerCase(), { id: o.addressId, ...o.address });
  });
  return [...seen.values()].sort((a, b) => a.id - b.id);
}
