import Icon from '../../components/Icon';
import { DesignBadge, DueBadge } from '../../components/StatusBadges';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import Badge from '../../components/Badge';
import DesignThumb from '../../components/DesignThumb';
import OrderTracker from '../../components/OrderTracker';
import PageHeader from '../../components/PageHeader';
import PrintOnGarment from '../../components/PrintOnGarment';
import { useAdminData } from '../../context/AdminDataContext';
import { useAdminSettings } from '../../context/AdminSettingsContext';
import { useAuth } from '../../context/AuthContext';
import { useModal } from '../../context/ModalContext';
import { useToast } from '../../context/ToastContext';
import { COLORS, GARMENT_NAMES, METHOD_NAMES, ORDER_STATUSES, SIZES } from '../../data/catalog';
import useDesignViewer from '../../hooks/useDesignViewer';
import '../../styles/jobsheet.css';
import { costBreakdown, customerContactOf } from '../../utils/admin';
import { dueStatus } from '../../utils/due';
import { addressToText, findById, formatPeso, today } from '../../utils/format';
import { paidAmount } from '../../utils/orders';

const CANCEL_REASONS = ['Customer asked to cancel', 'Duplicate order', 'Design is not suitable', 'Payment problem', 'Other'];

// A box with a title
function Section({ title, children }) {
  return (
    <div className="card">
      <h3>{title}</h3>
      <div style={{ marginTop: '.8rem' }}>{children}</div>
    </div>
  );
}

export default function OrderDetails() {
  const { id } = useParams();
  const data = useAdminData();
  const settings = useAdminSettings();
  const { user } = useAuth();
  const modal = useModal();
  const toast = useToast();
  const navigate = useNavigate();
  const view = useDesignViewer();
  const backTo = '/admin/orders' + ((useLocation().state || {}).from || ''); // keeps the Orders filters

  const o = findById(data.orders, Number(id));
  if (!o.id) return <Navigate to="/admin/orders" replace />;

  const contact = customerContactOf(data, o);
  const address = o.address || {};
  const design = findById(data.designs, o.designId);
  const payments = data.payments.filter((p) => p.orderId === o.id);
  const paid = paidAmount(data.payments, o.id);
  const balance = o.total - paid;
  const due = dueStatus(o);
  const canCancel = ['placed', 'in production', 'shipped'].includes(o.status);
  const log = [...(o.adminLog || [])].reverse(); // newest first

  // Make a change, write it in the admin log, and offer Undo
  async function change(options, message, type = 'success') {
    const { before, saved } = await data.changeOrder(o.id, { ...options, who: user.name });
    if (saved) toast(message, type, () => data.restoreOrder(before));
  }

  // UPDATE: change the status
  function askStatus() {
    modal.open({
      title: 'Update order #' + o.id,
      no: 'Cancel',
      body: (
        <>
          <label>
            Status
            <select name="status" required defaultValue={o.status === 'cancelled' ? 'placed' : o.status}>
              {ORDER_STATUSES.filter((s) => s !== 'cancelled').map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <p className="note">To stop an order, use <b>Cancel order</b> instead. It asks for a reason.</p>
        </>
      ),
      onOk(values) {
        if (values.status === o.status) return 'That is already the status. Choose a different one.';
        change({ patch: { status: values.status, cancelReason: undefined }, text: 'Changed status from ' + o.status + ' to ' + values.status }, 'Order #' + o.id + ' is now "' + values.status + '".');
      },
    });
  }

  // UPDATE: change the due date
  function askDue() {
    modal.open({
      title: 'Change the due date',
      no: 'Cancel',
      body: (
        <label>
          New due date
          <input name="due" type="date" defaultValue={o.due} required />
          <small className="err">Choose a date</small>
        </label>
      ),
      onOk(values) {
        if (values.due < o.date) return 'The due date can’t be before the order date (' + o.date + ').';
        if (values.due === o.due) return 'That is already the due date.';
        change({ patch: { due: values.due }, text: 'Changed the due date from ' + o.due + ' to ' + values.due }, 'Due date changed to ' + values.due + '.');
      },
    });
  }

  // UPDATE: cancel with a reason (unpaid payment requests are removed)
  function askCancel() {
    modal.open({
      title: 'Cancel order #' + o.id + '?',
      danger: true,
      ok: 'Cancel order',
      no: 'Keep order',
      body: (
        <>
          <p className="mute">{paid > 0 ? 'The customer paid ' + formatPeso(paid) + '. Remember to refund it.' : 'Nothing has been paid yet.'}</p>
          <label>
            Reason
            <select name="reason" required defaultValue="">
              <option value="">Choose a reason</option>
              {CANCEL_REASONS.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
            <small className="err">Please choose a reason</small>
          </label>
          <label>
            Note (optional)
            <input name="note" placeholder="e.g. Customer called on Monday" />
          </label>
        </>
      ),
      onOk(values) {
        const reason = values.reason + (values.note.trim() ? ' – ' + values.note.trim() : '');
        change(
          { patch: { status: 'cancelled', cancelReason: reason }, payments: (list) => list.filter((p) => !(p.orderId === o.id && p.status === 'pending')), text: 'Cancelled the order: ' + reason },
          'Order #' + o.id + ' cancelled.',
          'info'
        );
      },
    });
  }

  // UPDATE: confirm a payment or record cash (with Undo)
  function markPaid(p) {
    change(
      {
        payments: (list) => list.map((x) => (x.id === p.id ? { ...x, status: 'paid', date: today(), method: x.method || 'Cash', ref: x.ref || 'TH-' + String(Date.now()).slice(-8) } : x)),
        text: 'Marked the ' + formatPeso(p.amount) + ' payment as paid',
      },
      'Payment of ' + formatPeso(p.amount) + ' marked as paid.'
    );
  }

  // DELETE: remove a wrong payment record
  function askDeletePayment(p) {
    modal.open({
      title: 'Delete this payment?',
      danger: true,
      ok: 'Delete',
      no: 'Keep it',
      body: <p className="mute">The {formatPeso(p.amount)} payment record will be removed from this order and from the customer’s account.</p>,
      async onOk() {
        await change({ payments: (list) => list.filter((x) => x.id !== p.id), text: 'Deleted the ' + formatPeso(p.amount) + ' payment record' }, 'Payment deleted.', 'info');
      },
    });
  }

  // DELETE: remove the whole order. You must type the order number.
  function askDelete() {
    modal.open({
      title: 'Delete order #' + o.id + ' for good?',
      danger: true,
      ok: 'Delete order',
      no: 'Keep it',
      body: (
        <>
          <p className="mute">This removes the order, its payments and its messages for everyone. It can’t be undone. If the customer just changed their mind, use <b>Cancel order</b> instead.</p>
          <label>
            Type <b>{o.id}</b> to confirm
            <input name="confirm" autoComplete="off" required />
            <small className="err">Type the order number</small>
          </label>
        </>
      ),
      async onOk(values) {
        if (values.confirm.trim() !== String(o.id)) return 'That is not the order number. Type ' + o.id + ' to confirm.';
        const deleted = await data.deleteOrderCompletely(o.id);
        if (deleted) toast('Order #' + o.id + ' deleted.', 'info');
      },
    });
  }

  // ----- money (profit needs the costs from the database) -----
  let money = null;
  if (settings.status === 'ready') {
    const cost = costBreakdown(o, settings.costs);
    const profit = o.total - cost.total;
    money = (
      <>
        <dt>Garment cost</dt>
        <dd>{formatPeso(cost.garment)}</dd>
        <dt>Printing cost</dt>
        <dd>{formatPeso(cost.printing)}</dd>
        <dt>Courier cost</dt>
        <dd>{formatPeso(cost.courier)}</dd>
        <dt>Estimated cost</dt>
        <dd>
          <b>{formatPeso(cost.total)}</b>
        </dd>
        <dt>Estimated profit</dt>
        <dd>
          <b>{formatPeso(profit)}</b> ({Math.round((profit / o.total) * 100)}%)
        </dd>
      </>
    );
  }

  return (
    <>
      <PageHeader title={'Order #' + o.id} />
      <div className="stack">
        <button className="btn ghost s" style={{ alignSelf: 'flex-start' }} onClick={() => navigate(backTo)}>
          <Icon name="back" /> All orders
        </button>

        {/* Summary */}
        <div className="card">
          <div className="row" style={{ alignItems: 'flex-start' }}>
            <div>
              <h2>
                {GARMENT_NAMES[o.garmentId]} × {o.quantity}
              </h2>
              <div className="mute sm">
                {contact.name} · placed {o.date}
              </div>
              <div style={{ marginTop: '.5rem', display: 'flex', gap: '.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <Badge status={o.status} />
                <span>
                  Due <b>{o.due}</b>
                </span>
                <DueBadge due={due} />
              </div>
            </div>
            <div className="acts">
              <button className="btn" onClick={askStatus}>
                Update status
              </button>
              <button className="btn ghost" onClick={askDue}>
                Change due date
              </button>
              {canCancel && (
                <button className="btn danger" onClick={askCancel}>
                  Cancel order
                </button>
              )}
            </div>
          </div>
          {o.status === 'cancelled' && (
            <p className="note bad" role="alert">
              This order was cancelled{o.cancelReason ? ': ' + o.cancelReason : ''}.
            </p>
          )}
          <OrderTracker order={o} />
        </div>

        {/* What was ordered: full width, with the parts side by side */}
        <Section title="What was ordered">
          <div className="jobsheet">
            {/* 1. the details and the sizes */}
            <div className="jobsheet-col">
            <dl>
              <dt>Garment</dt>
              <dd>{GARMENT_NAMES[o.garmentId]}</dd>
              <dt>Colour</dt>
              <dd>
                <span style={{ display: 'inline-block', width: '.9rem', height: '.9rem', borderRadius: '50%', background: COLORS[o.color] || '#ccc', border: '1px solid var(--border)', marginRight: '.4rem', verticalAlign: 'middle' }} />
                {o.color}
              </dd>
              <dt>Printing</dt>
              <dd>{METHOD_NAMES[o.methodId]}</dd>
              <dt>Print location</dt>
              <dd>{o.location}</dd>
              <dt>Sizes</dt>
              <dd>{SIZES.filter((s) => o.sizes[s]).map((s) => s + ' × ' + o.sizes[s]).join(', ')}</dd>
            </dl>
            </div>

            {/* 2. the design */}
            <div className="jobsheet-col">
              <label style={{ marginTop: 0 }}>Design</label>
              <div style={{ display: 'flex', gap: '.8rem', alignItems: 'center', marginTop: '.4rem' }}>
                {design.id && <DesignThumb design={design} size={72} onClick={() => view(design)} />}
                <span>
                  <b>{design.name || 'No design'}</b>
                  <span className="mute sm"> · {design.file}</span>
                  {design.status && (
                    <span style={{ display: 'block', marginTop: '.4rem' }}>
                      <DesignBadge status={design.status} />
                    </span>
                  )}
                </span>
              </div>
            </div>

            {/* 3. how it sits on the garment */}
            {design.id && (
              <div className="jobsheet-col">
                <label style={{ marginTop: 0 }}>On the garment</label>
                <div style={{ marginTop: '.4rem' }}>
                  <PrintOnGarment order={o} design={design} size={150} />
                </div>
              </div>
            )}
          </div>
        </Section>

        {/* What admins changed */}
        <Section title="Admin changes">
          {log.length === 0 ? (
            <p className="mute">No admin changes yet. Changes you make here are listed with your name and the time.</p>
          ) : (
            log.map((entry, i) => (
              <div key={entry.at + i} style={{ padding: '.6rem 0', borderTop: i === 0 ? 0 : '1px solid var(--border)' }}>
                <div className="mute sm">
                  {new Date(entry.at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })} · {entry.who}
                </div>
                <div>{entry.text}</div>
              </div>
            ))
          )}
        </Section>

        {/* Danger zone */}
        <div className="card" style={{ borderColor: 'var(--chart-danger)' }}>
          <div className="row">
            <div>
              <h3>Delete this order</h3>
              <div className="mute sm">Removes the order, its payments and its messages. Only for mistakes, such as test or duplicate orders.</div>
            </div>
            <button className="btn danger" onClick={askDelete}>
              <Icon name="trash" /> Delete order…
            </button>
          </div>
        </div>

        {/* Money, payments and delivery side by side (at the bottom) */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(280px, 100%),1fr))', gap: '1rem', alignItems: 'start' }}>
          {/* Money */}
          <Section title="Money">
            <dl>
              <dt>Order total</dt>
              <dd>{formatPeso(o.total)}</dd>
              <dt>Paid</dt>
              <dd>{formatPeso(paid)}</dd>
              <dt>Balance</dt>
              <dd>
                <b>{o.status === 'cancelled' ? '—' : formatPeso(balance)}</b>
              </dd>
              {money}
            </dl>
            {settings.status === 'loading' && <p className="mute sm">Loading profit figures…</p>}
            {settings.status === 'error' && (
              <div className="note">
                Profit figures need the database settings, which could not be loaded.
                <div style={{ marginTop: '.6rem' }}>
                  <button className="btn ghost s" onClick={settings.retry}>
                    Try again
                  </button>
                </div>
              </div>
            )}
          </Section>

          {/* Payments */}
          <Section title="Payments">
            {payments.length === 0 && <p className="mute">No payments.</p>}
            {payments.map((p, i) => (
              <div className="row" key={p.id} style={{ padding: '.6rem 0', borderTop: i === 0 ? 0 : '1px solid var(--border)' }}>
                <span>
                  {formatPeso(p.amount)} <span className="mute sm">{p.method ? '· ' + p.method : p.cod ? '· cash' : ''}</span>
                </span>
                <span className="acts">
                  <Badge status={p.status} />
                  {(p.status === 'verifying' || p.status === 'pending') && (
                    <button className="btn s" onClick={() => markPaid(p)}>
                      {p.status === 'verifying' ? 'Confirm payment' : 'Mark as paid'}
                    </button>
                  )}
                  <button className="btn danger s" aria-label={'Delete the ' + formatPeso(p.amount) + ' payment'} onClick={() => askDeletePayment(p)}>
                    Delete
                  </button>
                </span>
              </div>
            ))}
          </Section>

          {/* Where it goes */}
          <Section title={o.delivery === 'pickup' ? 'Pickup' : 'Delivery'}>
            <dl>
              <dt>Customer</dt>
              <dd>{contact.name}</dd>
              <dt>Phone</dt>
              <dd>{contact.phone ? <a href={'tel:' + contact.phone.replace(/\s/g, '')}>{contact.phone}</a> : '—'}</dd>
              <dt>Method</dt>
              <dd>{o.delivery === 'pickup' ? 'Customer picks up at the shop' : 'Courier delivery'}</dd>
              {o.delivery !== 'pickup' && (
                <>
                  <dt>Address</dt>
                  <dd>{addressToText(address)}</dd>
                </>
              )}
            </dl>
          </Section>
        </div>
      </div>
    </>
  );
}
