import { AlertBadge } from '../../components/StatusBadges';
import { useEffect, useRef } from 'react';
import Badge from '../../components/Badge';
import { useSearchParams } from 'react-router-dom';
import MoneyField from '../../components/MoneyField';
import PageHeader from '../../components/PageHeader';
import SettingsGate from '../../components/SettingsGate';
import ViewTabs from '../../components/ViewTabs';
import { useAdminData } from '../../context/AdminDataContext';
import { useAdminSettings } from '../../context/AdminSettingsContext';
import { useAuth } from '../../context/AuthContext';
import { useModal } from '../../context/ModalContext';
import { useToast } from '../../context/ToastContext';
import { GARMENT_NAMES, METHOD_NAMES } from '../../data/catalog';
import { DEFAULT_PRICES } from '../../data/defaults';
import { formatPeso } from '../../utils/format';
import CostsContent from './Costs';

const copyOf = (object) => JSON.parse(JSON.stringify(object));

// A badge that shows how much we earn on a price
function MarginBadge({ price, cost }) {
  if (price <= 0) return <AlertBadge>No price</AlertBadge>;
  const margin = Math.round(((price - cost) / price) * 100);
  if (price < cost) return <AlertBadge>Below cost ({margin}%)</AlertBadge>;
  if (margin < 15) return <Badge status="pending">Low margin ({margin}%)</Badge>;
  return <Badge status="approved">Margin {margin}%</Badge>;
}

function PriceRow({ label, price, cost, extra }) {
  return (
    <div className="row" style={{ padding: '.7rem 0', borderTop: '1px solid var(--border)' }}>
      <div>
        <b>{label}</b>
        <div className="mute sm">
          Your cost {formatPeso(cost)}
          {extra}
        </div>
      </div>
      <div className="acts" style={{ alignItems: 'center' }}>
        <b style={{ fontSize: '1.1rem' }}>{formatPeso(price)}</b>
        <MarginBadge price={price} cost={cost} />
      </div>
    </div>
  );
}

// A list of what changed, like "T-shirt ₱250 → ₱280"
function priceChanges(oldPrices, newPrices) {
  const changes = [];
  Object.keys(GARMENT_NAMES).forEach((id) => {
    if (oldPrices.garments[id] !== newPrices.garments[id]) changes.push(GARMENT_NAMES[id] + ' ' + formatPeso(oldPrices.garments[id]) + ' → ' + formatPeso(newPrices.garments[id]));
  });
  Object.keys(METHOD_NAMES).forEach((id) => {
    const o = oldPrices.methods[id];
    const n = newPrices.methods[id];
    if (o.perPiece !== n.perPiece) changes.push(METHOD_NAMES[id] + ' per piece ' + formatPeso(o.perPiece) + ' → ' + formatPeso(n.perPiece));
    if (o.setupFee !== n.setupFee) changes.push(METHOD_NAMES[id] + ' setup fee ' + formatPeso(o.setupFee) + ' → ' + formatPeso(n.setupFee));
  });
  if (oldPrices.courier !== newPrices.courier) changes.push('Courier fee ' + formatPeso(oldPrices.courier) + ' → ' + formatPeso(newPrices.courier));
  return changes;
}

function PricingContent() {
  const settings = useAdminSettings();
  const { prices, costs } = settings;
  const data = useAdminData();
  const { user } = useAuth();
  const modal = useModal();
  const toast = useToast();

  // which view is open: ?view=costs shows "Our costs"
  const [params, setParams] = useSearchParams();
  const view = params.get('view') === 'costs' ? 'costs' : 'prices';

  // the newest settings, for the Undo button (which runs a few seconds later)
  const latest = useRef(settings);
  useEffect(() => {
    latest.current = settings;
  }, [settings]);

  // Save new prices in the database, write the history, and offer Undo
  async function savePrices(newPrices, changes, message) {
    const before = copyOf(prices);
    await settings.save(newPrices, costs); // if this fails, the popup shows the error
    const entry = { at: new Date().toISOString(), who: user.name, changes };
    data.addPriceHistory(entry);
    toast(message, 'success', async () => {
      try {
        await latest.current.save(before, latest.current.costs);
        data.removePriceHistory(entry.at);
      } catch (error) {
        toast(error.message, 'error');
      }
    });
  }

  // UPDATE: change the prices customers pay (applies to new orders right away)
  function askEdit() {
    let warnedFor = ''; // remembers which below-cost warning the admin has already seen
    modal.open({
      title: 'Edit prices',
      ok: 'Save prices',
      no: 'Cancel',
      body: (
        <>
          <p className="mute">Amounts in pesos. Applies to new orders right away.</p>
          <h3 style={{ marginTop: '1rem' }}>Garments</h3>
          <div className="r2">
            {Object.keys(GARMENT_NAMES).map((id) => (
              <MoneyField key={id} name={'g' + id} label={GARMENT_NAMES[id]} value={prices.garments[id]} />
            ))}
          </div>
          <h3 style={{ marginTop: '1rem' }}>Printing fee per piece</h3>
          <div className="r2">
            {Object.keys(METHOD_NAMES).map((id) => (
              <MoneyField key={id} name={'pp' + id} label={METHOD_NAMES[id]} value={prices.methods[id].perPiece} />
            ))}
          </div>
          <h3 style={{ marginTop: '1rem' }}>Setup fee (one time per order)</h3>
          <div className="r2">
            {Object.keys(METHOD_NAMES).map((id) => (
              <MoneyField key={id} name={'su' + id} label={METHOD_NAMES[id]} value={prices.methods[id].setupFee} />
            ))}
          </div>
          <h3 style={{ marginTop: '1rem' }}>Delivery</h3>
          <MoneyField name="courier" label="Courier fee per order" value={prices.courier} />
        </>
      ),
      async onOk(values) {
        const next = { garments: {}, methods: {}, courier: Number(values.courier) };
        const belowCost = [];
        let valid = next.courier >= 0;

        Object.keys(GARMENT_NAMES).forEach((id) => {
          const n = Number(values['g' + id]);
          if (!(n > 0)) valid = false;
          next.garments[id] = n;
          if (n < (costs.garments[id] || 0)) belowCost.push(GARMENT_NAMES[id]);
        });
        Object.keys(METHOD_NAMES).forEach((id) => {
          const perPiece = Number(values['pp' + id]);
          const setupFee = Number(values['su' + id]);
          if (!(perPiece >= 0) || !(setupFee >= 0)) valid = false;
          next.methods[id] = { perPiece, setupFee };
          if (perPiece < (costs.methods[id] || 0)) belowCost.push(METHOD_NAMES[id] + ' printing');
        });
        if (next.courier < (costs.courier || 0)) belowCost.push('Courier delivery');

        if (!valid) return 'Prices must be numbers. Garment prices must be above zero.';
        const changes = priceChanges(prices, next);
        if (changes.length === 0) return 'No prices were changed.';

        // error prevention: warn once if something is priced below cost, then let the admin confirm
        const warning = belowCost.join(', ');
        if (belowCost.length > 0 && warnedFor !== warning) {
          warnedFor = warning;
          return 'Below your cost: ' + warning + '. You would lose money on each sale. Press “Save prices” again to confirm.';
        }
        await savePrices(next, changes, 'Prices saved successfully. New orders will use the updated prices.');
      },
    });
  }

  // UPDATE: go back to the default prices
  function askReset() {
    const changes = priceChanges(prices, DEFAULT_PRICES);
    if (changes.length === 0) return toast('Prices are already the default prices.', 'info');
    modal.open({
      title: 'Reset to default prices?',
      danger: true,
      ok: 'Reset prices',
      no: 'Keep my prices',
      body: (
        <>
          <p className="mute">Customers will pay the default prices on new orders right away:</p>
          <p style={{ marginTop: '.6rem' }}>
            {changes.map((c) => (
              <span key={c}>
                {c}
                <br />
              </span>
            ))}
          </p>
        </>
      ),
      async onOk() {
        await savePrices(copyOf(DEFAULT_PRICES), ['Reset to default prices', ...changes], 'Prices reset to defaults.');
      },
    });
  }

  // example: 24 T-shirts, screen print, courier
  const pieces = 24;
  const exTotal = (prices.garments[1] + prices.methods[1].perPiece) * pieces + prices.methods[1].setupFee + prices.courier;
  const exCost = (costs.garments[1] + costs.methods[1]) * pieces + costs.courier;
  const exProfit = exTotal - exCost;

  return (
    <>
      <PageHeader
        title="Pricing"
        cta={
          view === 'prices' && (
            <button className="btn" onClick={askEdit}>
              Edit prices
            </button>
          )
        }
      />
      <div className="stack">
        <ViewTabs
          label="Pricing views"
          tabs={[
            { id: 'prices', label: 'Prices customers pay' },
            { id: 'costs', label: 'Our costs' },
          ]}
          current={view}
          onChange={(id) => setParams(id === 'prices' ? {} : { view: id }, { replace: true })}
        />
        {view === 'costs' ? (
          <CostsContent />
        ) : (
          <>
        <div className="note" style={{ marginTop: 0 }}>
          New prices apply to <b>new orders right away</b>. Orders already placed keep the price the customer agreed to.
        </div>

        <div className="card">
          <h2>Garments</h2>
          <div className="mute sm" style={{ marginBottom: '.5rem' }}>
            Price of one blank garment
          </div>
          {Object.keys(GARMENT_NAMES).map((id) => (
            <PriceRow key={id} label={GARMENT_NAMES[id]} price={prices.garments[id]} cost={costs.garments[id] || 0} />
          ))}
        </div>

        <div className="card">
          <h2>Printing</h2>
          <div className="mute sm" style={{ marginBottom: '.5rem' }}>
            Fee per printed piece, plus a one-time setup fee
          </div>
          {Object.keys(METHOD_NAMES).map((id) => (
            <PriceRow key={id} label={METHOD_NAMES[id]} price={prices.methods[id].perPiece} cost={costs.methods[id] || 0} extra={' · Setup fee ' + formatPeso(prices.methods[id].setupFee)} />
          ))}
        </div>

        <div className="card">
          <h2>Delivery</h2>
          <div className="mute sm" style={{ marginBottom: '.5rem' }}>
            Courier fee per order (pickup is free)
          </div>
          <PriceRow label="Courier delivery" price={prices.courier} cost={costs.courier || 0} />
        </div>

        <div className="card">
          <h3>Example</h3>
          <p style={{ marginTop: '.5rem' }}>
            {pieces} T-shirts, screen print, courier delivery: the customer pays <b>{formatPeso(exTotal)}</b> and you earn about <b>{formatPeso(exProfit)}</b> ({Math.round((exProfit / exTotal) * 100)}%).
          </p>
        </div>

        <div className="card">
          <div className="row">
            <h3>Price changes</h3>
            <button className="btn ghost s" onClick={askReset}>
              Reset to default prices
            </button>
          </div>
          {data.priceHistory.length === 0 && (
            <p className="mute" style={{ marginTop: '.7rem' }}>
              No price changes yet.
            </p>
          )}
          {data.priceHistory.slice(0, 8).map((entry) => (
            <div key={entry.at} style={{ padding: '.7rem 0', borderTop: '1px solid var(--border)', marginTop: '.7rem' }}>
              <div className="mute sm">
                {new Date(entry.at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })} · {entry.who}
              </div>
              <div>
                {entry.changes.map((c) => (
                  <span key={c}>
                    {c}
                    <br />
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
          </>
        )}
      </div>
    </>
  );
}

export default function Pricing() {
  return (
    <SettingsGate title="Pricing">
      <PricingContent />
    </SettingsGate>
  );
}
