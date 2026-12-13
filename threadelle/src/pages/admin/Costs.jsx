import { useEffect, useRef } from 'react';
import MoneyField from '../../components/MoneyField';
import { useAdminSettings } from '../../context/AdminSettingsContext';
import { useModal } from '../../context/ModalContext';
import { useToast } from '../../context/ToastContext';
import { GARMENT_NAMES, METHOD_NAMES } from '../../data/catalog';
import { DEFAULT_COSTS } from '../../data/defaults';
import { formatPeso } from '../../utils/format';

const copyOf = (object) => JSON.parse(JSON.stringify(object));

// What it costs us to make things. Shown inside the Pricing page ("Costs").
export default function CostsContent() {
  const settings = useAdminSettings();
  const { prices, costs } = settings;
  const modal = useModal();
  const toast = useToast();

  const latest = useRef(settings);
  useEffect(() => {
    latest.current = settings;
  }, [settings]);

  // Save costs in the database and offer Undo
  async function saveCosts(newCosts, message, type) {
    const before = copyOf(costs);
    await settings.save(prices, newCosts); // if this fails, the popup shows the error
    toast(message, type, async () => {
      try {
        await latest.current.save(latest.current.prices, before);
      } catch (error) {
        toast(error.message, 'error');
      }
    });
  }

  // UPDATE: change the costs used to estimate profit (with Undo)
  function askEdit() {
    modal.open({
      title: 'Edit costs',
      ok: 'Save costs',
      no: 'Cancel',
      body: (
        <>
          <p className="mute">Amounts in pesos.</p>
          <h3 style={{ marginTop: '1rem' }}>Blank garment (per piece)</h3>
          <div className="r2">
            {Object.keys(GARMENT_NAMES).map((id) => (
              <MoneyField key={id} name={'garment' + id} label={GARMENT_NAMES[id]} value={costs.garments[id] || 0} />
            ))}
          </div>
          <h3 style={{ marginTop: '1rem' }}>Printing (per piece)</h3>
          <div className="r2">
            {Object.keys(METHOD_NAMES).map((id) => (
              <MoneyField key={id} name={'method' + id} label={METHOD_NAMES[id]} value={costs.methods[id] || 0} />
            ))}
          </div>
          <h3 style={{ marginTop: '1rem' }}>Delivery</h3>
          <MoneyField name="courier" label="Courier cost per order" value={costs.courier || 0} />
        </>
      ),
      async onOk(values) {
        const next = { garments: {}, methods: {}, courier: Number(values.courier) };
        let valid = next.courier >= 0;
        Object.keys(GARMENT_NAMES).forEach((id) => {
          const n = Number(values['garment' + id]);
          if (!(n >= 0)) valid = false;
          next.garments[id] = n;
        });
        Object.keys(METHOD_NAMES).forEach((id) => {
          const n = Number(values['method' + id]);
          if (!(n >= 0)) valid = false;
          next.methods[id] = n;
        });
        if (!valid) return 'Costs must be zero or more.'; // shown inside the popup
        await saveCosts(next, 'Costs saved. Profit figures are updated.', 'success');
      },
    });
  }

  // UPDATE: go back to the default costs
  function askReset() {
    modal.open({
      title: 'Reset costs to defaults?',
      danger: true,
      ok: 'Reset costs',
      no: 'Keep my costs',
      body: <p className="mute">Your current costs will be replaced and profit figures will change.</p>,
      async onOk() {
        await saveCosts(copyOf(DEFAULT_COSTS), 'Costs reset to defaults.', 'info');
      },
    });
  }

  return (
    <>
      <div className="stack">
        <div className="card">
          <div className="row">
            <div>
              <h2>Costs</h2>
              <div className="mute sm">Used to estimate profit. Change them when your supplier prices change.</div>
            </div>
            <div className="acts">
              <button className="btn ghost" onClick={askReset}>
                Reset to defaults
              </button>
              <button className="btn" onClick={askEdit}>
                Edit costs
              </button>
            </div>
          </div>
        </div>

        <div className="card">
          <h3>Blank garment (per piece)</h3>
          <dl style={{ marginTop: '.8rem' }}>
            {Object.keys(GARMENT_NAMES).map((id) => (
              <div key={id} style={{ display: 'contents' }}>
                <dt>{GARMENT_NAMES[id]}</dt>
                <dd>{formatPeso(costs.garments[id] || 0)}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="card">
          <h3>Printing (per piece)</h3>
          <dl style={{ marginTop: '.8rem' }}>
            {Object.keys(METHOD_NAMES).map((id) => (
              <div key={id} style={{ display: 'contents' }}>
                <dt>{METHOD_NAMES[id]}</dt>
                <dd>{formatPeso(costs.methods[id] || 0)}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="card">
          <h3>Delivery</h3>
          <dl style={{ marginTop: '.8rem' }}>
            <dt>Courier cost per order</dt>
            <dd>{formatPeso(costs.courier || 0)}</dd>
          </dl>
        </div>

        <p className="note">Setup fees paid by customers count as income. Profit = order total − garment cost − printing cost − courier cost.</p>
      </div>
    </>
  );
}
