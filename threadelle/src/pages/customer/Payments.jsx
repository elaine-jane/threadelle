import Icon from '../../components/Icon';
import Badge from '../../components/Badge';
import PageHeader from '../../components/PageHeader';
import { useCustomerData } from '../../context/CustomerDataContext';
import { useModal } from '../../context/ModalContext';
import { useToast } from '../../context/ToastContext';
import { findById, formatPeso } from '../../utils/format';
import { cardBrand, expiryError, isValidCardNumber, maskNumber, paymentLabel } from '../../utils/payment';
import useOrderActions from './useOrderActions';

export default function Payments() {
  const data = useCustomerData();
  const modal = useModal();
  const toast = useToast();
  const { openPayNow } = useOrderActions();

  // hide unpaid payments of cancelled orders
  const list = data.payments.filter((p) => findById(data.orders, p.orderId).status !== 'cancelled' || p.status === 'paid');

  function askUnlink(method) {
    modal.open({
      title: 'Remove this payment method?',
      danger: true,
      ok: 'Remove',
      no: 'Keep it',
      body: <p className="mute">{method.label} will be unlinked from your account.</p>,
      onOk() {
        data.removeSavedMethod(method.id);
        toast('Payment method removed.', 'info');
      },
    });
  }

  function linkGcash() {
    modal.open({
      title: 'Link a GCash number',
      ok: 'Link',
      body: (
        <>
          <label>
            GCash mobile number
            <input name="mob" inputMode="tel" placeholder="09XX XXX XXXX" required />
            <small className="err">Enter your mobile number</small>
          </label>
          <label>
            Name on GCash account
            <input name="nm" required />
            <small className="err">Enter the account name</small>
          </label>
          <p className="note">We never ask for your MPIN or OTP. Prototype only: use any sample number.</p>
        </>
      ),
      onOk(values) {
        const number = values.mob.replace(/\D/g, '');
        if (!/^(09|639)\d{9}$/.test(number)) return 'Enter a valid GCash mobile number (09XX XXX XXXX).';
        data.addSavedMethod({
          type: 'GCash',
          mobile: number,
          label: 'GCash ' + maskNumber(number),
        });
        toast('GCash number linked.');
      },
    });
  }

  function linkCard() {
    modal.open({
      title: 'Link a card',
      ok: 'Link',
      body: (
        <>
          <label>
            Card type
            <select name="kind">
              <option>credit</option>
              <option>debit</option>
            </select>
          </label>
          <label>
            Card number
            <input name="no" inputMode="numeric" placeholder="1234 5678 9012 3456" required />
            <small className="err">Enter the card number</small>
          </label>
          <label>
            Name on card
            <input name="nm" required />
            <small className="err">Enter the name on the card</small>
          </label>
          <label>
            Expiry (MM/YY)
            <input name="exp" placeholder="MM/YY" required />
            <small className="err">Enter the expiry date</small>
          </label>
          <p className="note">Prototype only: use the test card 4242 4242 4242 4242. We only keep the last 4 digits.</p>
        </>
      ),
      onOk(values) {
        const number = values.no.replace(/\s/g, '');
        if (!isValidCardNumber(number)) return 'That card number does not look right. Please check it.';
        const error = expiryError(values.exp);
        if (error) return error;
        const brand = cardBrand(number) || 'Card';
        data.addSavedMethod({
          type: 'Card',
          last4: number.slice(-4),
          brand,
          label: brand + ' ' + values.kind + ' ···· ' + number.slice(-4),
        });
        toast('Card linked.');
      },
    });
  }

  return (
    <>
      <PageHeader title="Payments" />

      {/* only shown once the customer has linked something (they can save GCash or a card when paying) */}
      {data.savedMethods.length > 0 && (
        <div className="card">
          <div className="row">
            <div>
              <h3>Linked payment methods</h3>
              <div className="mute sm">Link GCash or a card for faster checkout. We never store full card numbers.</div>
            </div>
            <div className="acts">
              <button className="btn ghost s" onClick={linkGcash}>
                + Link GCash
              </button>
              <button className="btn ghost s" onClick={linkCard}>
                + Link card
              </button>
            </div>
          </div>
          {data.savedMethods.map((s) => (
            <div
              className="row"
              key={s.id}
              style={{
                padding: '.6rem 0',
                borderTop: '1px solid var(--border)',
                marginTop: '.6rem',
              }}
            >
              <span className="with-icon">
                <Icon name={s.type === 'GCash' ? 'phone' : 'card'} size={18} />
                {s.label}
              </span>
              <button className="btn danger s" onClick={() => askUnlink(s)}>
                Remove
              </button>
            </div>
          ))}
        </div>
      )}

      {list.length === 0 ? (
        <div className="card empty" style={{ marginTop: data.savedMethods.length ? '1rem' : 0 }}>
          <b>No payments yet</b>
          Payments appear when you place an order.
        </div>
      ) : (
        <div className="stack" style={{ marginTop: data.savedMethods.length ? '1rem' : 0 }}>
          {list.map((p) => {
            let info = 'Due before delivery';
            if (p.status === 'paid') info = p.method + ' · ' + p.date + (p.ref ? ' · Ref ' + p.ref : '');
            else if (p.status === 'verifying') info = p.method + ' · awaiting confirmation, ref ' + p.ref;
            else if (p.cod) info = p.method + ' · pay in cash';
            return (
              <div className="card row" key={p.id}>
                <div>
                  <b>{formatPeso(p.amount)}</b> <span className="mute">for order #{p.orderId}</span> <Badge>{paymentLabel(p, data.payments, data.orders)}</Badge>
                  <div className="mute sm">{info}</div>
                </div>
                <div className="acts">
                  <Badge status={p.status} />
                  {p.status === 'pending' && !p.cod && (
                    <button className="btn s" onClick={() => openPayNow(p)}>
                      Pay now
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
