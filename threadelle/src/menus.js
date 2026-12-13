// The menu of each dashboard. "path" is the page address after /customer, /staff or /admin.
export const MENUS = {
  customer: [
    { path: '', label: 'Home' },
    { path: 'orders', label: 'My orders' },
    { path: 'designs', label: 'My designs' },
    { path: 'payments', label: 'Payments' },
    { path: 'messages', label: 'Messages' },
  ],
  staff: [
    { path: '', label: 'Dashboard' },
    { path: 'orders', label: 'Orders' },
    { path: 'designs', label: 'Designs' },
    { path: 'payments', label: 'Payments' },
    { path: 'prices', label: 'Prices' },
    { path: 'messages', label: 'Messages' },
  ],
  admin: [
    { path: '', label: 'Overview' },
    { path: 'orders', label: 'Orders' },
    { path: 'customers', label: 'Customers' },
    { path: 'sales', label: 'Sales' },
    { path: 'balances', label: 'Unpaid balances' },
    { path: 'designs', label: 'Designs' },
    { path: 'prices', label: 'Pricing' },
    { path: 'team', label: 'Team' },
  ],
};

export const PORTAL_NAMES = {
  customer: 'Customer portal',
  staff: 'Staff portal',
  admin: 'Admin portal',
};
