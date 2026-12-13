import Icon from '../../components/Icon';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import Badge from '../../components/Badge';
import GarmentPreview from '../../components/GarmentPreview';
import OrderTracker from '../../components/OrderTracker';
import PageHeader from '../../components/PageHeader';
import { GARMENT_NAMES, METHOD_INFO, SIZES } from '../../data/catalog';
import { useCustomerData } from '../../context/CustomerDataContext';
import { addressToText, findById, formatPeso } from '../../utils/format';
import { orderName, paidAmount } from '../../utils/orders';
import useOrderActions from './useOrderActions';

export default function OrderDetails() {
  const { id } = useParams();
  const data = useCustomerData();
  const navigate = useNavigate();
  const { askCancel, openPayNow } = useOrderActions();

  const o = findById(data.orders, Number(id));
  if (!o.id) return <Navigate to="/customer/orders" replace />;

  const design = findById(data.designs, o.designId);
  const address = o.address || {};
  const balance = o.total - paidAmount(data.payments, o.id);
  const payments = data.payments.filter((p) => p.orderId === o.id);
  const sizeText = SIZES.filter((s) => o.sizes[s]).map((s) => s + ' × ' + o.sizes[s]).join(', ');

  const paymentsCard = (
    <div className="card">
      <div className="row">
        <h3>Payments</h3>
        {o.status !== 'cancelled' && balance > 0 && <span className="mute sm">Balance {formatPeso(balance)}</span>}
      </div>
      {payments.length === 0 && <p className="mute">No payments.</p>}
      {payments.map((p) => (
        <div className="row" key={p.id} style={{ padding: '.6rem 0', borderTop: '1px solid var(--border)', marginTop: '.6rem' }}>
          <span>
            {formatPeso(p.amount)} {p.method ? '· ' + p.method : ''}
          </span>
          <span className="acts">
            <Badge status={p.status} />
            {p.status === 'pending' && !p.cod && o.status !== 'cancelled' && (
              <button className="btn s" onClick={() => openPayNow(p)}>
                Pay now
              </button>
            )}
          </span>
        </div>
      ))}
    </div>
  );

  return (
    <>
      <PageHeader title="Order details" />
      <div className="stack">
        <button className="btn ghost s" style={{ alignSelf: 'flex-start' }} onClick={() => navigate('/customer/orders')}>
          <Icon name="back" /> All orders
        </button>

        <div className="card">
          <div className="row">
            <div>
              <h2>
                Order #{o.id} · {orderName(o)}
              </h2>
              <div className="mute sm">Placed {o.date}</div>
            </div>
            <div className="acts">
              <Badge status={o.status} />
              <button className="btn ghost s" onClick={() => navigate('/customer/messages/' + o.id)}>
                Message us
              </button>
            </div>
          </div>
          <OrderTracker order={o} />
        </div>

        <div className="card">
          <h3>Details</h3>
          <dl className="leaders" style={{ marginTop: '.8rem' }}>
            <dt>Garment</dt>
            <dd>
              {GARMENT_NAMES[o.garmentId]}, {o.color}
            </dd>
            <dt>Sizes</dt>
            <dd>{sizeText}</dd>
            <dt>Design</dt>
            <dd>
              {design.name || '—'} · {o.location}
            </dd>
            <dt>Printing</dt>
            <dd>{findById(METHOD_INFO, o.methodId).name}</dd>
            <dt>Delivery</dt>
            <dd>
              {o.delivery === 'pickup' ? (
                'Pick up at shop'
              ) : (
                <>
                  {address.first} {address.last} · {address.phone}
                  <br />
                  {addressToText(address)}
                </>
              )}
            </dd>
            <dt>{o.delivery === 'pickup' ? 'Ready by' : 'Arrives by'}</dt>
            <dd>{o.due}</dd>
          </dl>
        </div>

        {/* Preview on the left, payments on the right (stacked on phones) */}
        {design.id ? (
          <div className="r2" style={{ gap: '1rem', alignItems: 'start' }}>
            <div className="card">
              <h3>How it will look</h3>
              <GarmentPreview
                key={o.location}
                item={{ garmentId: o.garmentId, color: o.color, location: o.location, methodId: o.methodId, imageUrl: design.preview, fileName: design.file, placement: o.placement, layers: design.kind === 'layout' ? design.layers : null }}
              />
            </div>
            {paymentsCard}
          </div>
        ) : (
          paymentsCard
        )}

        {o.status === 'placed' && (
          <div>
            <button className="btn danger" onClick={() => askCancel(o)}>
              Cancel this order
            </button>
          </div>
        )}
        {o.status === 'in production' && <p className="note">Printing has started, so this order can no longer be cancelled online. Message us if something is wrong.</p>}
      </div>
    </>
  );
}
