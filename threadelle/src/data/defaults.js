// The starting prices and costs. "Reset to defaults" on the admin pages goes back to these.
export const DEFAULT_PRICES = {
  garments: { 1: 250, 2: 380, 3: 650, 4: 420 },
  methods: { 1: { perPiece: 40, setupFee: 500 }, 2: { perPiece: 60, setupFee: 0 }, 3: { perPiece: 90, setupFee: 300 } },
  courier: 150,
};

// What it costs us to make things
export const DEFAULT_COSTS = {
  garments: { 1: 150, 2: 230, 3: 400, 4: 250 }, // one blank garment
  methods: { 1: 20, 2: 35, 3: 55 },             // printing cost per piece
  courier: 100,                                 // one courier delivery
};

export const DEFAULT_TEAM = [
  { id: 1, name: 'Maria Santos', email: 'maria@threadelle.com', role: 'Admin', active: true, last: 'Active now', you: true },
  { id: 2, name: 'Mark Reyes', email: 'mark@threadelle.com', role: 'Staff', active: true, last: 'Today, 9:12 AM' },
  { id: 3, name: 'Liza Dizon', email: 'liza@threadelle.com', role: 'Staff', active: true, last: 'Yesterday' },
  { id: 4, name: 'Paolo Cruz', email: 'paolo@threadelle.com', role: 'Staff', active: false, last: '3 weeks ago' },
];

// Sample customer accounts. Customers create their own accounts; admins can look at them,
// fix their contact details, and deactivate an account.
export const DEFAULT_CUSTOMERS = [
  { id: 1, name: 'Ana Cruz', email: 'ana@example.com', phone: '0917 123 4567', joined: '2026-09-15', active: true },
  { id: 2, name: 'Ben Reyes', email: 'ben@example.com', phone: '0918 555 0101', joined: '2026-10-20', active: true },
  { id: 3, name: 'Carla Mendoza', email: 'carla@example.com', phone: '0920 222 3344', joined: '2026-08-02', active: false },
];
