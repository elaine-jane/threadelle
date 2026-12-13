// Payment helpers: card checks, validation and building the payment record.

export function maskNumber(number) {
  return '•••• ' + String(number).slice(-4);
}

export function cardBrand(number) {
  if (/^4/.test(number)) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(number)) return 'Mastercard';
  if (/^3[47]/.test(number)) return 'American Express';
  return '';
}

// Luhn check: a standard way to test if a card number is valid
export function isValidCardNumber(number) {
  if (!/^\d{13,19}$/.test(number)) return false;
  let sum = 0;
  let double = false;
  for (let i = number.length - 1; i >= 0; i--) {
    let digit = Number(number[i]);
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  return sum % 10 === 0;
}

// Returns an error message, or '' if the expiry date is fine
export function expiryError(text) {
  const match = /^(\d\d)\/(\d\d)$/.exec(text);
  if (!match || Number(match[1]) < 1 || Number(match[1]) > 12) return 'Enter the expiry date as MM/YY.';
  if (new Date(2000 + Number(match[2]), Number(match[1]), 1) < new Date()) return 'This card has expired.';
  return '';
}

// Which part of the order a payment is: "Full payment", "Down payment" or "Balance".
// Worked out from the order's other payments (oldest first), nothing extra is stored.
export function paymentLabel(payment, payments, orders) {
  const same = payments.filter((p) => p.orderId === payment.orderId).sort((a, b) => a.id - b.id);
  if (same.length > 1) return same[0].id === payment.id ? 'Down payment' : 'Balance';
  // only one payment left: full, unless it covers just part of the order
  const order = orders.find((o) => o.id === payment.orderId);
  if (order && payment.amount < order.total) return 'Down payment';
  return 'Full payment';
}

// The starting values of a payment form
export function newPayDetails(savedMethods, fullName) {
  const gcash = savedMethods.find((s) => s.type === 'GCash') || {};
  const card = savedMethods.find((s) => s.type === 'Card') || {};
  return {
    method: 'GCash',
    savedGcashId: gcash.id || 0,
    savedCardId: card.id || 0,
    gcashMobile: '',
    gcashName: fullName || '',
    saveGcash: false,
    cardKind: 'credit',
    cardNumber: '',
    cardName: '',
    cardExpiry: '',
    cardCvv: '',
    saveCard: false,
    bank: 'BDO',
    bankSenderName: '',
    bankRef: '',
    proofName: '',
  };
}

// Check the payment form. Returns an error message, or '' if all is fine.
export function validatePayment(d) {
  if (d.method === 'GCash') {
    if (d.savedGcashId) return '';
    if (!/^(09|639)\d{9}$/.test(String(d.gcashMobile).replace(/\D/g, ''))) return 'Enter a valid GCash mobile number (09XX XXX XXXX).';
    if (!d.gcashName.trim()) return 'Enter the name on your GCash account.';
    return '';
  }
  if (d.method === 'Card') {
    const cvvOk = /^\d{3,4}$/.test(d.cardCvv);
    if (d.savedCardId) return cvvOk ? '' : 'Enter the 3 or 4 digit security code.';
    if (!isValidCardNumber(String(d.cardNumber).replace(/\s/g, ''))) return 'That card number does not look right. Please check it.';
    if (!d.cardName.trim()) return 'Enter the name as printed on the card.';
    const expiry = expiryError(d.cardExpiry);
    if (expiry) return expiry;
    return cvvOk ? '' : 'Enter the 3 or 4 digit security code.';
  }
  if (d.method === 'Bank transfer') {
    if (!d.bankSenderName.trim()) return 'Enter the name on the account you sent from.';
    if (!d.bankRef.trim()) return 'Enter the transfer reference number from your bank receipt.';
  }
  return '';
}

// Turn a payment form into a payment record.
// Every payment must be confirmed by staff first (the server decides this too).
// Also returns a new saved method (GCash number or card) when the customer asked to save it.
export function buildPaymentRecord(d, savedMethods) {
  const ref = 'TH-' + String(Date.now()).slice(-8);

  if (d.method === 'GCash') {
    const saved = savedMethods.find((s) => s.id === d.savedGcashId);
    const number = saved ? saved.mobile : d.gcashMobile.replace(/\D/g, '');
    const saveMethod = !saved && d.saveGcash ? { type: 'GCash', mobile: number, label: 'GCash ' + maskNumber(number) } : null;
    return { record: { method: 'GCash ' + maskNumber(number), status: 'verifying', ref }, saveMethod };
  }

  if (d.method === 'Card') {
    const saved = savedMethods.find((s) => s.id === d.savedCardId);
    const number = d.cardNumber.replace(/\s/g, '');
    const last4 = saved ? saved.last4 : number.slice(-4);
    const brand = saved ? saved.brand : cardBrand(number) || 'Card';
    const saveMethod = !saved && d.saveCard ? { type: 'Card', last4, brand, label: brand + ' ' + d.cardKind + ' ···· ' + last4 } : null;
    return { record: { method: brand + ' ···· ' + last4, status: 'verifying', ref }, saveMethod };
  }

  return { record: { method: 'Bank transfer · ' + d.bank, status: 'verifying', ref: d.bankRef }, saveMethod: null };
}
