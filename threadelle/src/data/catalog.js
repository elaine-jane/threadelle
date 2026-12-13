import { formatPeso } from '../utils/format';

// Things that do not change: names, icons (see components/Icon.jsx), descriptions.
// The PRICES come from the database (see hooks/useCatalog.js).
export const GARMENT_INFO = [
  { id: 1, name: 'T-shirt', icon: 'tshirt', text: 'Everyday soft cotton' },
  { id: 2, name: 'Polo shirt', icon: 'polo', text: 'Smart, good for uniforms' },
  { id: 3, name: 'Hoodie', icon: 'hoodie', text: 'Warm fleece pullover' },
  { id: 4, name: 'Jersey', icon: 'jersey', text: 'Breathable sports fit' },
];

export const GARMENT_NAMES = Object.fromEntries(GARMENT_INFO.map((g) => [g.id, g.name]));

export const COLORS = { White: '#f4f4f4', Black: '#23242b', Navy: '#1f2f5c', Red: '#c0392b', Gray: '#8b8f9a' };

export const METHOD_INFO = [
  { id: 1, name: 'Screen print', text: 'Best for 24+ pieces, lasts longest.' },
  { id: 2, name: 'DTF print', text: 'Full colour and photos, any quantity.' },
  { id: 3, name: 'Embroidery', text: 'Stitched logo, premium look.' },
];

export const LOCATIONS = ['Front', 'Back', 'Sleeve'];
export const SIZES = ['S', 'M', 'L', 'XL'];
export const WIZARD_STEPS = ['Garment', 'Design', 'Delivery', 'Payment'];
export const BANKS = { BDO: '0012 3456 7890', BPI: '1234 5678 90', UnionBank: '0010 2030 4050' };

// Put the database prices into the catalog the wizard uses
export function buildCatalog(prices) {
  if (!prices || !prices.garments || !prices.methods || prices.courier == null) {
    throw new Error('The price list from the server is incomplete.');
  }
  const courierFee = Number(prices.courier);
  return {
    garments: GARMENT_INFO.map((g) => ({ ...g, price: Number(prices.garments[g.id]) })),
    methods: METHOD_INFO.map((m) => ({
      ...m,
      perPiece: Number(prices.methods[m.id].perPiece),
      setupFee: Number(prices.methods[m.id].setupFee),
    })),
    delivery: {
      courier: { name: 'Courier delivery', icon: 'truck', fee: courierFee, text: formatPeso(courierFee) + ' · arrives 3–5 days after printing' },
      pickup: { name: 'Pick up at our shop', icon: 'shop', fee: 0, text: 'Free · Rizal Street, Zamboanga City' },
    },
  };
}

export const METHOD_NAMES = Object.fromEntries(METHOD_INFO.map((m) => [m.id, m.name]));
export const ORDER_STATUSES = ['placed', 'in production', 'shipped', 'completed', 'cancelled'];
