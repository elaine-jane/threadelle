// All calls to the PHP backend live here.
import { API_BASE_URL } from '../config';

// Send one request and return the JSON answer. Throws an Error with a friendly message.
async function request(path, options = {}) {
  const token = sessionStorage.getItem('token');
  const headers = { ...(options.headers || {}) };
  if (token) headers.Authorization = 'Bearer ' + token;

  let response;
  try {
    response = await fetch(API_BASE_URL + path, { ...options, headers });
  } catch {
    throw new Error('Could not reach the server. Is XAMPP (Apache and MySQL) running?');
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error('The server sent an answer we could not read.');
  }

  // the login expired: go back to the sign-in page
  if (response.status === 401 && token && !path.startsWith('/auth/')) {
    sessionStorage.removeItem('token');
    sessionStorage.removeItem('user');
    window.location.assign('/login');
  }

  if (!response.ok) {
    throw new Error(data.message || 'Something went wrong. Please try again.');
  }
  return data;
}

function postJson(path, body) {
  return request(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

// ----- account -----
export function login(email, password) {
  return postJson('/auth/login.php', { email, password });
}

// account = { first_name, last_name, email, phone, password, customer_type, company_name }
export function register(account) {
  return postJson('/auth/register.php', account);
}

// ----- prices -----
export function getSettings() {
  return request('/api/admin/settings.php', { method: 'GET' });
}

export function saveSettings(settings) {
  return postJson('/api/admin/settings.php', settings);
}

// ----- messages (one conversation per order) -----
export const getMessages = () => request('/api/messages/index.php');
export const sendMessage = (orderId, text) => postJson('/api/messages/index.php', { orderId, text });
export const markMessagesRead = (orderId) => postJson('/api/messages/index.php', { action: 'read', orderId });

// ----- my own account (every role) -----
export const getProfile = () => request('/api/account/profile.php');
export const updateProfile = (changes) => postJson('/api/account/profile.php', { action: 'update', ...changes });
export const changePassword = (current, next) => postJson('/api/account/profile.php', { action: 'password', current, next });

// ----- accounts (admin only: Customers and Team pages) -----
export const resetUserPassword = (id, password) => postJson('/api/admin/users.php', { action: 'reset_password', id, password });
export const getUsers = () => request('/api/admin/users.php');
// role: 'customer' | 'staff' | 'admin'
export const setUserRole = (id, role, confirmEmail) => postJson('/api/admin/users.php', { action: 'set_role', id, role, confirm_email: confirmEmail || '' });
export const setUserActive = (id, active) => postJson('/api/admin/users.php', { action: 'set_active', id, active });
export const deleteUser = (id) => postJson('/api/admin/users.php', { action: 'delete', id });

// ----- orders -----
export const getOrders = () => request('/api/orders/index.php');
export const createOrder = (order) => postJson('/api/orders/index.php', order);
export const setOrderStatus = (id, status, reason) => postJson('/api/orders/status.php', { id, status, reason });
export const updateOrder = (id, changes) => postJson('/api/orders/update.php', { id, ...changes });
export const deleteOrder = (id) => postJson('/api/orders/delete.php', { id });

// ----- designs -----
export const getDesigns = () => request('/api/designs/index.php');
export function uploadDesign(name, file) {
  const form = new FormData();
  form.append('name', name);
  form.append('file', file);
  return request('/api/designs/index.php', { method: 'POST', body: form });
}
// a layout made in the design editor: { id?, name, garmentId, color, layers: [...] }
export const saveLayout = (layout) => postJson('/api/designs/layout.php', layout);
export const reviewDesign =(id, status, note) => postJson('/api/designs/review.php', { id, status, note });
export const deleteDesign = (id) => postJson('/api/designs/delete.php', { id });

// ----- payments -----
export const getPayments = () => request('/api/payments/index.php');
export const payPayment = (id, record) => postJson('/api/payments/pay.php', { id, ...record });
export const updatePayment = (id, changes) => postJson('/api/payments/update.php', { id, ...changes });
export const addPayment = (payment) => postJson('/api/payments/add.php', payment);
export const deletePayment = (id) => postJson('/api/payments/delete.php', { id });
