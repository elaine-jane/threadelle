import PageHeader from '../../components/PageHeader';
import useCatalog from '../../hooks/useCatalog';
import { formatPeso } from '../../utils/format';

const ROW = { padding: '.65rem 0', borderTop: '1px solid var(--border)' };

// Current prices from the database. Staff can look but not change them.
export default function Prices() {
  const state = useCatalog();

  if (state.status === 'loading') {
    return (
      <>
        <PageHeader title="Prices" />
        <div className="card empty">Loading database prices…</div>
      </>
    );
  }
  if (state.status === 'error') {
    return (
      <>
        <PageHeader title="Prices" />
        <div className="card empty">
          <b>We could not load the prices</b>
          {state.message}
          <div style={{ marginTop: '1rem' }}>
            <button className="btn" onClick={state.retry}>
              Try again
            </button>
          </div>
        </div>
      </>
    );
  }

  const { garments, methods, delivery } = state.catalog;
  return (
    <>
      <PageHeader title="Prices" />
      <div className="stack">
        <p className="note">Current prices for new orders. Contact an admin if a price needs to be changed.</p>
        <div className="card">
          <h2>Garments</h2>
          {garments.map((g) => (
            <div className="row" key={g.id} style={ROW}>
              <span>{g.name}</span>
              <b>{formatPeso(g.price)} each</b>
            </div>
          ))}
        </div>
        <div className="card">
          <h2>Printing</h2>
          {methods.map((m) => (
            <div className="row" key={m.id} style={ROW}>
              <span>{m.name}</span>
              <span>
                <b>{formatPeso(m.perPiece)} per piece</b> · {formatPeso(m.setupFee)} setup
              </span>
            </div>
          ))}
        </div>
        <div className="card">
          <h2>Delivery</h2>
          <div className="row" style={ROW}>
            <span>Courier delivery</span>
            <b>{formatPeso(delivery.courier.fee)} per order</b>
          </div>
          <div className="row" style={ROW}>
            <span>Pickup</span>
            <b>Free</b>
          </div>
        </div>
      </div>
    </>
  );
}
