import Icon from '../../components/Icon';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import DropZone from '../../components/DropZone';
import OptionButton from '../../components/OptionButton';
import OrderTracker from '../../components/OrderTracker';
import PageHeader from '../../components/PageHeader';
import PaymentForm from '../../components/PaymentForm';
import GarmentPreview from '../../components/GarmentPreview';
import Badge from '../../components/Badge';
import { useAuth } from '../../context/AuthContext';
import { useCustomerData } from '../../context/CustomerDataContext';
import { useToast } from '../../context/ToastContext';
import { COLORS, LOCATIONS, SIZES, WIZARD_STEPS } from '../../data/catalog';
import useCatalog from '../../hooks/useCatalog';
import { addressToText, findById, formatPeso } from '../../utils/format';
import { checkFile, describeFile } from '../../utils/files';
import { orderName } from '../../utils/orders';
import { buildPaymentRecord, newPayDetails, validatePayment } from '../../utils/payment';
import { calcPrice } from '../../utils/pricing';

// The starting state of the wizard
function startState(savedMethods, fullName, designId, addresses, phone) {
  const [first, ...rest] = (fullName || '').split(' ');
  return {
    step: 1, error: '',
    garmentId: 0, color: 'White', sizes: { S: 0, M: 0, L: 0, XL: 0 },
    mode: designId ? 'saved' : 'upload', designId: designId || 0, file: null, designName: '',
    location: 'Front', methodId: 1, placement: null, // placement: where the customer moved the artwork (null = standard spot)
    delivery: 'courier', addressId: addresses.length ? addresses[addresses.length - 1].id : 0,
    newAddress: { first: first || '', last: rest.join(' '), phone: phone || '', street: '', barangay: '', city: 'Zamboanga City', province: 'Zamboanga del Sur', zip: '' },
    payChoice: 'deposit', // 'deposit' = pay half now, 'full' = pay everything
    pay: newPayDetails(savedMethods, fullName),
  };
}

// The page: first load the prices from the database, then show the wizard
export default function NewOrder() {
  const catalogState = useCatalog();

  if (catalogState.status === 'loading') {
    return (
      <>
        <PageHeader title="New order" />
        <div className="card empty">Loading prices…</div>
      </>
    );
  }
  if (catalogState.status === 'error') {
    return (
      <>
        <PageHeader title="New order" />
        <div className="card empty">
          <b>We could not load the prices</b>
          {catalogState.message}
          <div style={{ marginTop: '1rem' }}>
            <button className="btn" onClick={catalogState.retry}>
              Try again
            </button>
          </div>
        </div>
      </>
    );
  }
  return <Wizard catalog={catalogState.catalog} />;
}

function Wizard({ catalog }) {
  const data = useCustomerData();
  const toast = useToast();
  const { user } = useAuth();
  const preselected = (useLocation().state || {}).designId;

  const [w, setW] = useState(() => startState(data.savedMethods, user.name, preselected, data.addresses, user.phone));
  const [placedId, setPlacedId] = useState(0);
  const price = calcPrice(w, catalog);

  useEffect(() => {
    if (preselected) toast('Pick a garment first, then your saved design is ready.', 'info');
    // only when the page opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // change part of the wizard state (and clear the error message)
  function set(patch) {
    setW((prev) => ({ ...prev, error: '', ...patch }));
  }
  const setPay = (patch) => set({ pay: { ...w.pay, ...patch } });

  function pickFile(file) {
    const error = checkFile(file);
    if (error) return set({ error });
    const info = describeFile(file);
    set({ file: info, designName: w.designName || info.name.replace(/\.[^.]+$/, '') });
  }

  // Check the current step. Returns an error message, or '' if OK.
  function stepError() {
    if (w.step === 1) {
      if (!w.garmentId) return 'Choose a garment type to continue.';
      if (!price.quantity) return 'Enter how many pieces you need in at least one size.';
    }
    if (w.step === 2) {
      if (w.mode === 'upload' && !w.file) return 'Upload your artwork file, or switch to a saved design.';
      if (w.mode === 'upload' && !w.designName.trim()) return 'Give your design a name so you can find it later.';
      if (w.mode === 'saved' && !w.designId) return 'Choose one of your saved designs.';
    }
    if (w.step === 3 && w.delivery === 'courier' && w.addressId === 0) {
      const a = w.newAddress;
      const required = [['first', 'first name'], ['last', 'last name'], ['phone', 'mobile number'], ['street', 'house number and street'], ['barangay', 'barangay'], ['city', 'city or municipality'], ['province', 'province'], ['zip', 'postal code']];
      const missing = required.find(([key]) => !String(a[key]).trim());
      if (missing) return 'Please enter the ' + missing[1] + '.';
      if (String(a.phone).replace(/\D/g, '').length < 10) return 'Enter a valid mobile number so the courier can reach you.';
    }
    if (w.step === 4) return validatePayment(w.pay);
    return '';
  }

  function next() {
    const error = stepError();
    if (error) return set({ error });
    if (w.step === 4) return place();
    set({ step: w.step + 1 });
  }

  async function place() {
    if (w.busy) return;
    const cod = w.pay.method === 'COD';
    const firstAmount = w.payChoice === 'full' ? price.total : price.total / 2;
    const built = cod ? null : buildPaymentRecord(w.pay, data.savedMethods);
    const layout = chosenDesign(w, data).kind === 'layout'; // a design-editor layout says itself where everything goes

    set({ busy: true, error: '' });
    let id;
    try {
      id = await data.placeOrder({
      garmentId: w.garmentId, color: w.color, sizes: w.sizes, quantity: price.quantity,
      methodId: w.methodId, location: layout ? 'Custom' : w.location, placement: layout ? null : w.placement, delivery: w.delivery, total: price.total,
      designId: w.designId, newDesign: w.mode === 'upload' ? { name: w.designName.trim(), file: w.file.file } : null,
      addressId: w.addressId, newAddress: w.delivery === 'courier' && w.addressId === 0 ? w.newAddress : null,
      cod, codLabel: w.delivery === 'pickup' ? 'Cash at pickup' : 'Cash on delivery', firstAmount,
      record: built && built.record, saveMethod: built && built.saveMethod,
      });
    } catch (e) {
      return set({ busy: false, error: e.message });
    }
    setPlacedId(id);
    toast(cod ? 'Order placed. Pay in cash when it arrives.' : 'Order placed. We will confirm your payment within 1 business day.');
  }

  if (placedId) return <OrderPlaced orderId={placedId} />;

  const amountNow = w.payChoice === 'full' ? price.total : price.total / 2;
  const design = chosenDesign(w, data);

  return (
    <>
      <PageHeader title="New order" />
      <div className="wsteps">
        {WIZARD_STEPS.map((name, i) => (
          <span key={name} className={i + 1 === w.step ? 'on' : i + 1 < w.step ? 'ok' : ''}>
            {i + 1 < w.step ? <Icon name="check" size={14} /> : i + 1 + '.'} {name}
          </span>
        ))}
      </div>

      <div className="wz">
        <div className="card">
          {w.error && (
            <div className="note bad" role="alert">
              {w.error}
            </div>
          )}

          {w.step === 1 && <StepGarment w={w} set={set} catalog={catalog} price={price} />}
          {w.step === 2 && <StepDesign w={w} set={set} catalog={catalog} data={data} pickFile={pickFile} />}
          {w.step === 3 && <StepDelivery w={w} set={set} catalog={catalog} data={data} />}
          {w.step === 4 && <StepPayment w={w} set={set} setPay={setPay} price={price} data={data} amountNow={amountNow} />}

          <div className="nav2">
            {w.step > 1 ? (
              <button className="btn ghost" onClick={() => set({ step: w.step - 1 })}>
                Back
              </button>
            ) : (
              <span />
            )}
            <button className="btn" onClick={next} disabled={w.busy}>
              {w.step === 4 ? (w.busy ? 'Placing your order…' : 'Place order') : 'Continue'}
            </button>
          </div>
        </div>

        <div className="wz-side">
          {/* steps 1 and 2: the preview comes first (on phones even above the form). Steps 3 and 4: the total comes first */}
          <div className={'card' + (w.step <= 2 ? ' wz-top' : ' wz-after')}>
            <h3>How it will look</h3>
            <GarmentPreview
              key={design.kind === 'layout' ? 'layout' + design.id : w.location}
              item={{
                garmentId: w.garmentId, color: w.color, location: w.location, methodId: w.methodId, imageUrl: design.preview, fileName: design.file, placement: w.placement,
                layers: design.kind === 'layout' ? design.layers : null,
              }}
              onPlacementChange={design.kind === 'layout' ? undefined : (placement) => set({ placement })}
            />
          </div>
          <Summary w={w} price={price} design={design} />
        </div>
      </div>
    </>
  );
}

function chosenDesign(w, data) {
  if (w.mode === 'saved') return findById(data.designs, w.designId);
  if (w.file) return { name: w.designName || w.file.name, file: w.file.name, preview: w.file.img ? w.file.url : '' };
  return {};
}

// The order summary box on the right
function Summary({ w, price, design }) {
  return (
    <div className="card sumc">
      <h3>Your order</h3>
      <dl>
        <dt>Garment</dt>
        <dd>{price.garment.name ? price.garment.name + ', ' + w.color : '—'}</dd>
        <dt>Pieces</dt>
        <dd>{price.quantity || '—'}</dd>
        <dt>Design</dt>
        <dd>{design.name || '—'}</dd>
        <dt>Printing</dt>
        <dd>
          {price.method.name}, {design.kind === 'layout' ? 'your own layout' : w.location}
          {design.kind !== 'layout' && w.placement && ' (your own position)'}
        </dd>
        <dt>Delivery</dt>
        <dd>{w.delivery === 'pickup' ? 'Pick up' : 'Courier'}</dd>
        <dt>Items</dt>
        <dd>{formatPeso(price.subtotal)}</dd>
        <dt>Delivery fee</dt>
        <dd>{formatPeso(price.quantity ? price.deliveryFee : 0)}</dd>
      </dl>
      <div className="tot">
        <span>Total</span>
        <span>{formatPeso(price.total)}</span>
      </div>
    </div>
  );
}

function StepGarment({ w, set, catalog, price }) {
  return (
    <>
      <h2>What would you like to print on?</h2>
      <p className="mute">Pick a garment type, then a colour and how many of each size.</p>
      <div className="opts">
        {catalog.garments.map((g) => (
          <OptionButton key={g.id} selected={w.garmentId === g.id} onClick={() => set({ garmentId: g.id })}>
            <i>
              <Icon name={g.icon} size={28} />
            </i>
            <b>{g.name}</b>
            <span className="mute sm">{g.text}</span>
            <br />
            <b>{formatPeso(g.price)}</b> <span className="mute sm">each</span>
          </OptionButton>
        ))}
      </div>

      <label>Colour</label>
      <div className="sw">
        {Object.keys(COLORS).map((name) => (
          <button key={name} type="button" aria-pressed={w.color === name} aria-label={name} title={name} style={{ background: COLORS[name] }} onClick={() => set({ color: name })} />
        ))}
      </div>

      <label>
        How many of each size? <span className="mute" style={{ fontWeight: 400 }}>({price.quantity} total)</span>
      </label>
      <div className="sizes">
        {SIZES.map((s) => (
          <label key={s}>
            {s}
            <input type="number" min="0" placeholder="0" value={w.sizes[s] || ''} onChange={(e) => set({ sizes: { ...w.sizes, [s]: Math.max(0, parseInt(e.target.value) || 0) } })} />
          </label>
        ))}
      </div>
    </>
  );
}

function StepDesign({ w, set, catalog, data, pickFile }) {
  const usable = data.designs.filter((d) => d.status !== 'rejected');
  const layout = w.mode === 'saved' && findById(data.designs, w.designId).kind === 'layout';

  return (
    <>
      <h2>What should we print?</h2>
      <div className="opts" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <OptionButton selected={w.mode === 'upload'} onClick={() => set({ mode: 'upload' })}>
          <i>
            <Icon name="upload" size={26} />
          </i>
          <b>Upload a new file</b>
          <span className="mute sm">PNG, JPG, SVG or PDF</span>
        </OptionButton>
        <OptionButton selected={w.mode === 'saved'} onClick={() => set({ mode: 'saved' })}>
          <i>
            <Icon name="palette" size={26} />
          </i>
          <b>Use a saved design</b>
          <span className="mute sm">From My Designs</span>
        </OptionButton>
      </div>

      {w.mode === 'upload' ? (
        <>
          <DropZone onFile={pickFile}>
            {w.file ? (
              <>
                <b>{w.file.name}</b>
                <br />
                <span className="mute sm">{(w.file.size / 1024).toFixed(0)} KB · click to replace</span>
              </>
            ) : (
              <>
                <b>Drop your artwork here</b>
                <br />
                <span className="mute sm">or click to choose a file · 10 MB max</span>
              </>
            )}
          </DropZone>
          {w.file && /\.jpe?g$/i.test(w.file.name) && (
            <p className="note">JPG pictures keep their background. To print only the artwork, upload a PNG or SVG with a transparent background.</p>
          )}
          <label>
            Design name
            <input value={w.designName} onChange={(e) => set({ designName: e.target.value })} placeholder="e.g. Barangay Fun Run" />
          </label>
          <p className="note">Our team checks every new file within 1 business day. Printing starts once it is approved.</p>
        </>
      ) : (
        <div className="opts">
          {usable.map((d) => (
            <OptionButton key={d.id} selected={w.designId === d.id} onClick={() => set({ designId: d.id })}>
              <b>{d.name}</b>
              <span className="mute sm">{d.file}</span>
              <br />
              <Badge status={d.status} />
            </OptionButton>
          ))}
        </div>
      )}

      {layout ? (
        <p className="note">This design was made in the design editor, so it already says where every picture goes on the front, back and sleeves.</p>
      ) : (
        <>
          <label>Where on the garment?</label>
          <div className="opts" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}>
            {LOCATIONS.map((l) => (
              <OptionButton key={l} selected={w.location === l} onClick={() => set({ location: l, placement: null })}>
                <b>{l}</b>
              </OptionButton>
            ))}
          </div>
        </>
      )}

      <label>How should it be printed?</label>
      <div className="opts">
        {catalog.methods.map((m) => (
          <OptionButton key={m.id} selected={w.methodId === m.id} onClick={() => set({ methodId: m.id })}>
            <b>{m.name}</b>
            <span className="mute sm">{m.text}</span>
            <span className="mute sm">
              {formatPeso(m.perPiece)} per piece · Setup {formatPeso(m.setupFee)}
            </span>
          </OptionButton>
        ))}
      </div>

      <p className="note">Our designers will fit the artwork to the print area and confirm with you if anything needs fixing.</p>
    </>
  );
}

function StepDelivery({ w, set, catalog, data }) {
  const a = w.newAddress;
  const setAddress = (key) => (e) => set({ newAddress: { ...a, [key]: e.target.value } });
  const field = (key, label, props = {}) => (
    <label>
      {label}
      <input value={a[key]} onChange={setAddress(key)} {...props} />
    </label>
  );

  return (
    <>
      <h2>How do you want to get it?</h2>
      <div className="opts" style={{ gridTemplateColumns: '1fr 1fr' }}>
        {Object.entries(catalog.delivery).map(([key, d]) => (
          <OptionButton key={key} selected={w.delivery === key} onClick={() => set({ delivery: key })}>
            <i>
              <Icon name={d.icon} size={28} />
            </i>
            <b>{d.name}</b>
            <span className="mute sm">{d.text}</span>
          </OptionButton>
        ))}
      </div>

      {w.delivery === 'pickup' ? (
        <p className="note">We will message you when your order is ready. Bring your order number.</p>
      ) : (
        <>
          <label>Deliver to</label>
          <div className="stack" style={{ gap: '.5rem', marginTop: '.5rem' }}>
            {data.addresses.map((ad) => (
              <OptionButton key={ad.id} selected={w.addressId === ad.id} onClick={() => set({ addressId: ad.id })}>
                <b>
                  {ad.first} {ad.last}
                </b>{' '}
                <span className="mute sm">{ad.phone}</span>
                <br />
                <span className="sm">{addressToText(ad)}</span>
              </OptionButton>
            ))}
            <OptionButton selected={w.addressId === 0} onClick={() => set({ addressId: 0 })}>
              <b>+ Use a new address</b>
            </OptionButton>
          </div>

          {w.addressId === 0 && (
            <>
              <div className="r2">
                {field('first', 'First name')}
                {field('last', 'Last name')}
              </div>
              <div className="r2">{field('phone', 'Mobile number', { inputMode: 'tel', placeholder: '09XX XXX XXXX' })}</div>
              {field('street', 'House no., building, street')}
              <div className="r2">
                {field('barangay', 'Barangay')}
                {field('city', 'City or municipality')}
              </div>
              <div className="r2">
                {field('province', 'Province')}
                {field('zip', 'Postal code', { inputMode: 'numeric' })}
              </div>
            </>
          )}
        </>
      )}
    </>
  );
}

function StepPayment({ w, set, setPay, price, data, amountNow }) {
  const cod = w.pay.method === 'COD';
  const codText = w.delivery === 'pickup' ? 'Cash at pickup' : 'Cash on delivery';

  return (
    <>
      <h2>Review and pay</h2>
      <p className="mute">Check the summary on the right, then choose how to pay.</p>

      {!cod && (
        <>
          <label>How much now?</label>
          <div className="opts" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <OptionButton selected={w.payChoice === 'deposit'} onClick={() => set({ payChoice: 'deposit' })}>
              <b>50% deposit</b>
              <span className="mute sm">Pay {formatPeso(price.total / 2)} now, the rest before delivery</span>
            </OptionButton>
            <OptionButton selected={w.payChoice === 'full'} onClick={() => set({ payChoice: 'full' })}>
              <b>Pay in full</b>
              <span className="mute sm">Pay {formatPeso(price.total)} now</span>
            </OptionButton>
          </div>
        </>
      )}

      <label>Payment method</label>
      <div className="opts">
        {['GCash', 'Card', 'Bank transfer', 'COD'].map((m) => (
          <OptionButton key={m} selected={w.pay.method === m} onClick={() => setPay({ method: m })}>
            {m === 'COD' ? (
              <>
                <b>{codText}</b>
                <span className="mute sm">Pay in cash, nothing due now</span>
              </>
            ) : (
              <b>{m}</b>
            )}
          </OptionButton>
        ))}
      </div>

      {cod && (
        <p className="note">
          Nothing to pay now. Please have {formatPeso(price.total)} in cash ready {w.delivery === 'pickup' ? 'when you pick up your order' : 'for the courier when your order arrives'}.
        </p>
      )}

      <PaymentForm details={w.pay} onChange={setPay} savedMethods={data.savedMethods} amount={amountNow} />
      <p className="note">You can cancel for free until printing starts. Paid amounts are refunded to the same method.</p>
    </>
  );
}

// The "order placed" screen
function OrderPlaced({ orderId }) {
  const data = useCustomerData();
  const navigate = useNavigate();
  const o = findById(data.orders, orderId);
  const p = data.payments.find((x) => x.orderId === orderId) || {};

  let receipt = '';
  if (p.cod) receipt = 'Please pay ' + formatPeso(p.amount) + ' in cash ' + (o.delivery === 'pickup' ? 'when you pick up' : 'on delivery') + '.';
  else if (p.status === 'verifying') receipt = 'Payment submitted (ref ' + p.ref + '). We will confirm it within 1 business day.';
  else if (p.id) receipt = 'Paid ' + formatPeso(p.amount) + ' with ' + p.method + '. Reference ' + p.ref + '.';

  return (
    <>
      <PageHeader title="New order" />
      <div className="card stack" style={{ textAlign: 'center', maxWidth: '560px', margin: 'auto' }}>
        <div className="placed-icon">
          <Icon name="done" size={34} />
        </div>
        <h2>Order #{o.id} placed</h2>
        <p className="mute">
          {orderName(o)} · {formatPeso(o.total)}
          <br />
          Estimated {o.delivery === 'pickup' ? 'ready' : 'delivery'} by <b>{o.due}</b>
        </p>
        <OrderTracker order={o} />
        {receipt && <p className="note">{receipt}</p>}
        <p className="note">Next: we review your design, then start printing. You will see every update here.</p>
        <div className="acts" style={{ justifyContent: 'center' }}>
          <button className="btn" onClick={() => navigate('/customer/orders/' + o.id)}>
            Track this order
          </button>
          <button className="btn ghost" onClick={() => navigate('/customer')}>
            Back to home
          </button>
        </div>
      </div>
    </>
  );
}
