// Sample customer data kept in this browser (localStorage) until the real backend
// endpoints for orders, designs, payments and messages exist.
// When they do, replace the functions in context/CustomerDataContext.jsx with API calls.

const KEY = 'threadelle_mock_data_v2';

// Orders, designs and payments now come from the database.
// Messages are in the database too. Only the parts without a backend yet are kept here: saved payment methods,
// the team list, the customer list and the price history.
const SEED = {
  savedMethods: [
    { id: 1, type: 'GCash', mobile: '09171234567', label: 'GCash •••• 4567' },
    { id: 2, type: 'Card', last4: '4242', brand: 'Visa', label: 'Visa credit ···· 4242' },
  ],
};

export const MOCK_KEY = KEY;

export function loadMock() {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) {
      return { ...JSON.parse(JSON.stringify(SEED)), ...JSON.parse(saved) };
    }
  } catch {
    // ignore: start from the sample data
  }
  return JSON.parse(JSON.stringify(SEED));
}

export function saveMock(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // ignore: the data just will not be kept
  }
}
