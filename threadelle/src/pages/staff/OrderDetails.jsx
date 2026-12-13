import Icon from '../../components/Icon';
import { DesignBadge, DueBadge } from '../../components/StatusBadges';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import Badge from '../../components/Badge';
import DesignThumb from '../../components/DesignThumb';
import PrintOnGarment from '../../components/PrintOnGarment';
import useDesignViewer from '../../hooks/useDesignViewer';
import '../../styles/jobsheet.css';
import OrderTracker from '../../components/OrderTracker';
import PageHeader from '../../components/PageHeader';
import { customerContact, useStaffData } from '../../context/StaffDataContext';
import { COLORS, GARMENT_NAMES, METHOD_NAMES, SIZES } from '../../data/catalog';
import { dueStatus } from '../../utils/due';
import { addressToText, findById, formatPeso } from '../../utils/format';
import { paidAmount } from '../../utils/orders';
import useStaffActions from './useStaffActions';

// A small box of information: a title and rows of label + value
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
  const data = useStaffData();
  const navigate = useNavigate();
  const backTo = '/staff/orders' + ((useLocation().state || {}).from || ''); // keeps the Orders filters
  const { askStatus, markPaid } = useStaffActions();
  const view = useDesignViewer();

  const o = findById(data.orders, Number(id));
  if (!o.id) return <Navigate to="/staff/orders" replace />;

  const contact = customerContact(data, o);
  const address = o.address || {};
  const design = findById(data.designs, o.designId);
  const payments = data.payments.filter((p) => p.orderId === o.id);
  const paid = paidAmount(data.payments, o.id);
  const balance = o.total - paid;
  const thread = data.getThread(o.id);
  const last = thread[thread.length - 1];

  // due date message, only for orders that are still being worked on
  const due = dueStatus(o);
  const dueBadge = <DueBadge due={due} />;

  return (
    <>
      <PageHeader
        title={'Order #' + o.id}
        cta={
          <div className="acts no-print">
            <button className="btn ghost" onClick={() => window.print()}>
              Print job sheet
            </button>
          </div>
        }
      />
      <div className="stack">
        <button className="btn ghost s no-print" style={{ alignSelf: 'flex-start' }} onClick={() => navigate(backTo)}>
          <Icon name="back" /> All orders
        </button>

        {/* Summary: who, when, status */}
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
                {dueBadge}
              </div>
            </div>
            <div className="acts no-print">
              <button className="btn" onClick={() => askStatus(o)}>
                Update status
              </button>
              <button className="btn ghost" onClick={() => navigate('/staff/messages/' + o.id)}>
                Message customer
              </button>
            </div>
          </div>
          <OrderTracker order={o} />
        </div>

        {/* What to make: full width and compact */}
        <Section title="Job sheet: what to make">
          <div className="jobsheet">
            {/* 1. the details */}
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
            </dl>
            </div>

            {/* 2. the sizes, with the design under them */}
            <div className="jobsheet-col">
              <div className="mute sm">
                Sizes · <b>{o.quantity} pieces</b>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: '.4rem', marginTop: '.3rem' }}>
                {SIZES.map((s) => (
                  <div key={s} style={{ border: '1px solid var(--border)', borderRadius: '8px', padding: '.25rem', textAlign: 'center', opacity: o.sizes[s] ? 1 : 0.5 }}>
                    <div className="mute sm">{s}</div>
                    <b style={{ fontSize: '1.1rem' }}>{o.sizes[s] || 0}</b>
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', gap: '.7rem', alignItems: 'center', marginTop: '.9rem' }}>
                {design.id && <DesignThumb design={design} size={56} onClick={() => view(design)} />}
                <span>
                  <b>{design.name || 'No design'}</b>
                  <span className="mute sm"> · {design.file}</span>
                  {design.status && (
                    <span style={{ display: 'block', marginTop: '.3rem' }}>
                      <DesignBadge status={design.status} />
                    </span>
                  )}
                </span>
              </div>
            </div>

            {/* 3. how it sits on the garment (small) */}
            {design.id && (
              <div className="jobsheet-col">
                <PrintOnGarment order={o} design={design} size={110} />
              </div>
            )}
          </div>

          {/* Design warnings go underneath, full width, so they do not make a column taller */}
          {design.status === 'approved' && (
            <p className="note" style={{ marginTop: '.8rem' }}>
              Design approved. Ready to print.
            </p>
          )}
          {design.status === 'pending' && (
            <div className="note bad" role="alert" style={{ marginTop: '.8rem', display: 'flex', gap: '1rem', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <span>This design is not approved yet. Review it before printing.</span>
              <button type="button" className="btn ghost s no-print" onClick={() => navigate('/staff/designs')}>
                Review design
              </button>
            </div>
          )}
          {design.status === 'rejected' && (
            <p className="note bad" role="alert" style={{ marginTop: '.8rem' }}>
              This design was rejected{design.note ? ': ' + design.note : ''}. Do not print it.
            </p>
          )}
        </Section>

        {/* The smaller boxes sit side by side under the job sheet */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(280px, 100%),1fr))', gap: '1rem', alignItems: 'start' }}>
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
              <dt>{o.delivery === 'pickup' ? 'Ready by' : 'Arrive by'}</dt>
              <dd>{o.due}</dd>
            </dl>
          </Section>

          {/* Money */}
          <Section title="Payments">
            <dl>
              <dt>Order total</dt>
              <dd>{formatPeso(o.total)}</dd>
              <dt>Paid</dt>
              <dd>{formatPeso(paid)}</dd>
              <dt>Balance</dt>
              <dd>
                <b>{o.status === 'cancelled' ? '—' : formatPeso(balance)}</b>
              </dd>
            </dl>
            {payments.length === 0 && <p className="mute">No payments yet.</p>}
            {payments.map((p) => (
              <div className="row" key={p.id} style={{ padding: '.6rem 0', borderTop: '1px solid var(--border)', marginTop: '.6rem' }}>
                <span>
                  {formatPeso(p.amount)} <span className="mute sm">{p.method ? '· ' + p.method : p.cod ? '· cash' : ''}</span>
                </span>
                <span className="acts">
                  <Badge status={p.status} />
                  {p.status === 'verifying' && (
                    <button className="btn s no-print" onClick={() => markPaid(p)}>
                      Confirm payment
                    </button>
                  )}
                  {p.status === 'pending' && (
                    <button className="btn s no-print" onClick={() => markPaid(p)}>
                      Mark as paid
                    </button>
                  )}
                </span>
              </div>
            ))}
          </Section>

          {/* Last message */}
          <Section title="Messages">
            {last ? (
              <>
                <div className="mute sm">
                  {last.from === 'me' ? 'Customer' : 'You'} · {new Date(last.at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </div>
                <p style={{ marginTop: '.3rem' }}>{last.text}</p>
                {last.from === 'me' && <span className="badge b-bad">Needs reply</span>}
              </>
            ) : (
              <p className="mute">No messages yet.</p>
            )}
            <div className="no-print" style={{ marginTop: '.8rem' }}>
              <button className="btn ghost s" onClick={() => navigate('/staff/messages/' + o.id)}>
                Open chat
              </button>
            </div>
          </Section>
        </div>
      </div>
    </>
  );
}
