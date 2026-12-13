import { BANKS } from '../data/catalog';
import { formatPeso } from '../utils/format';
import { cardBrand } from '../utils/payment';
import OptionButton from './OptionButton';

// The payment details for GCash, card or bank transfer.
// "details" is the form data, "onChange(patch)" updates part of it.
export default function PaymentForm({ details, onChange, savedMethods, amount }) {
  const d = details;
  if (d.method === 'COD') return null;

  const savedGcash = savedMethods.filter((s) => s.type === 'GCash');
  const savedCards = savedMethods.filter((s) => s.type === 'Card');
  const title = { GCash: 'GCash details', Card: 'Card details', 'Bank transfer': 'Bank transfer details' }[d.method];

  // a text box that updates one field of the details
  function field(key, label, props = {}) {
    return (
      <label>
        {label}
        <input value={d[key]} onChange={(e) => onChange({ [key]: e.target.value })} {...props} />
      </label>
    );
  }

  function formatCardNumber(e) {
    // keep digits only, then add a space after every 4 digits
    const value = e.target.value.replace(/\D/g, '').slice(0, 19).replace(/(.{4})(?=.)/g, '$1 ');
    onChange({ cardNumber: value });
  }

  function formatExpiry(e) {
    // turn 1234 into 12/34
    const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
    onChange({ cardExpiry: digits.length > 2 ? digits.slice(0, 2) + '/' + digits.slice(2) : digits });
  }

  const cvv = field('cardCvv', 'Security code (CVV)', { inputMode: 'numeric', maxLength: 4, type: 'password', autoComplete: 'cc-csc' });

  return (
    <div className="card pdet">
      <h3>{title}</h3>
      <p className="note">Prototype only: no real payment is made. Please do not enter real card or account details.</p>

      {d.method === 'GCash' && (
        <>
          {savedGcash.length > 0 && (
            <div className="opts">
              {savedGcash.map((s) => (
                <OptionButton key={s.id} selected={d.savedGcashId === s.id} onClick={() => onChange({ savedGcashId: s.id })}>
                  <b>{s.label}</b>
                </OptionButton>
              ))}
              <OptionButton selected={!d.savedGcashId} onClick={() => onChange({ savedGcashId: 0 })}>
                <b>+ Another number</b>
              </OptionButton>
            </div>
          )}
          {!d.savedGcashId && (
            <>
              <div className="r2">
                {field('gcashMobile', 'GCash mobile number', { inputMode: 'tel', placeholder: '09XX XXX XXXX' })}
                {field('gcashName', 'Name on GCash account')}
              </div>
              <label className="chk">
                <input type="checkbox" checked={d.saveGcash} onChange={(e) => onChange({ saveGcash: e.target.checked })} />
                Save this GCash number for next time
              </label>
            </>
          )}
          <p className="note">After you place the order, a payment request appears in your GCash app. Approve it there. Never share your MPIN or OTP with anyone, including us.</p>
        </>
      )}

      {d.method === 'Card' && (
        <>
          {savedCards.length > 0 && (
            <div className="opts">
              {savedCards.map((s) => (
                <OptionButton key={s.id} selected={d.savedCardId === s.id} onClick={() => onChange({ savedCardId: s.id })}>
                  <b>{s.label}</b>
                </OptionButton>
              ))}
              <OptionButton selected={!d.savedCardId} onClick={() => onChange({ savedCardId: 0 })}>
                <b>+ Use a different card</b>
              </OptionButton>
            </div>
          )}
          {d.savedCardId ? (
            <div className="r2">{cvv}</div>
          ) : (
            <>
              <label>Card type</label>
              <div className="opts" style={{ gridTemplateColumns: '1fr 1fr' }}>
                <OptionButton selected={d.cardKind === 'credit'} onClick={() => onChange({ cardKind: 'credit' })}>
                  <b>Credit card</b>
                </OptionButton>
                <OptionButton selected={d.cardKind === 'debit'} onClick={() => onChange({ cardKind: 'debit' })}>
                  <b>Debit card</b>
                </OptionButton>
              </div>
              <label>
                Card number
                <input value={d.cardNumber} onChange={formatCardNumber} inputMode="numeric" autoComplete="cc-number" placeholder="1234 5678 9012 3456" maxLength={23} />
              </label>
              <small className="mute">{cardBrand(d.cardNumber.replace(/\s/g, ''))}</small>
              {field('cardName', 'Name on card', { autoComplete: 'cc-name' })}
              <div className="r2">
                <label>
                  Expiry (MM/YY)
                  <input value={d.cardExpiry} onChange={formatExpiry} inputMode="numeric" placeholder="MM/YY" maxLength={5} autoComplete="cc-exp" />
                </label>
                {cvv}
              </div>
              <label className="chk">
                <input type="checkbox" checked={d.saveCard} onChange={(e) => onChange({ saveCard: e.target.checked })} />
                Save this card for next time
              </label>
            </>
          )}
          <p className="note">We only keep the last 4 digits. Try the test card 4242 4242 4242 4242.</p>
        </>
      )}

      {d.method === 'Bank transfer' && (
        <>
          <label>
            Pay to
            <select value={d.bank} onChange={(e) => onChange({ bank: e.target.value })}>
              {Object.keys(BANKS).map((bank) => (
                <option key={bank}>{bank}</option>
              ))}
            </select>
          </label>
          <div className="note">
            <b>Send {formatPeso(amount)} to:</b>
            <br />
            Threadelle Printing Co.
            <br />
            {d.bank} · Account no. {BANKS[d.bank]}
            <br />
            Add your order number as the message if your bank allows it.
          </div>
          {field('bankSenderName', 'Name on the account you sent from')}
          {field('bankRef', 'Transfer reference number', { placeholder: 'From your bank receipt' })}
          <label>
            Proof of payment (screenshot, photo or PDF)
            <input type="file" accept=".png,.jpg,.jpeg,.pdf" onChange={(e) => onChange({ proofName: e.target.files[0] ? e.target.files[0].name : '' })} />
          </label>
          {d.proofName && <p className="sm mute">Attached: {d.proofName}</p>}
          <p className="note">We confirm transfers within 1 business day. Printing starts after we verify it.</p>
        </>
      )}
    </div>
  );
}
