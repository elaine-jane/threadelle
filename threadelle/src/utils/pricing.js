import { SIZES } from '../data/catalog';

// Work out the price of the order being built in the wizard.
// "w" is the wizard state, "catalog" has the current prices.
export function calcPrice(w, catalog) {
  const garment = catalog.garments.find((g) => g.id === w.garmentId) || {};
  const method = catalog.methods.find((m) => m.id === w.methodId) || {};
  const quantity = SIZES.reduce((sum, size) => sum + (Number(w.sizes[size]) || 0), 0);
  const deliveryFee = catalog.delivery[w.delivery].fee;

  let subtotal = 0;
  if (garment.id) {
    subtotal = (garment.price + method.perPiece) * quantity;
    if (quantity > 0) subtotal += method.setupFee;
  }
  const total = subtotal + (quantity > 0 ? deliveryFee : 0);
  return { garment, method, quantity, subtotal, deliveryFee, total };
}
