import Icon from './Icon';
import { ATTENTION, SORTS, VIEWS } from '../hooks/useOrderFilters';

// The search box, sort list and filter buttons above a list of orders,
// plus the "Showing 3 of 12 orders" line and the "nothing found" message.
export default function OrderFilterBar({ filters }) {
  const { view, sort, query, setParam, clearFilters, counts, shown, filtering, total } = filters;

  function chip(v) {
    const selected = view === v.id;
    return (
      <button key={v.id} type="button" className={selected ? 'btn s' : 'btn ghost s'} aria-pressed={selected} onClick={() => setParam('status', v.id, 'all')}>
        {v.icon && <Icon name={v.icon} size={14} />} {v.label} <span style={{ opacity: 0.75 }}>{counts[v.id]}</span>
      </button>
    );
  }

  return (
    <>
      <div className="card">
        <div className="r2" style={{ gridTemplateColumns: '2fr 1fr', alignItems: 'end' }}>
          <label style={{ marginTop: 0 }}>
            Search orders
            <input type="search" value={query} onChange={(e) => setParam('q', e.target.value, '')} placeholder="Order number, customer, design or garment" autoComplete="off" />
          </label>
          <label style={{ marginTop: 0 }}>
            Sort by
            <select value={sort} onChange={(e) => setParam('sort', e.target.value, 'due')}>
              {SORTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap', marginTop: '1rem', alignItems: 'center' }} role="group" aria-label="Filter by status">
          {VIEWS.map(chip)}
          <span aria-hidden="true" style={{ borderLeft: '1px solid var(--border)', alignSelf: 'stretch', margin: '0 .3rem' }} />
          {ATTENTION.map(chip)}
        </div>
      </div>

      <div className="row" aria-live="polite">
        <span className="mute sm">
          Showing {shown.length} of {total} order{total === 1 ? '' : 's'}
        </span>
        {filtering && (
          <button className="btn ghost s" onClick={clearFilters}>
            Clear filters
          </button>
        )}
      </div>

      {shown.length === 0 && (
        <div className="card empty">
          <b>No orders match</b>
          Try a different search or filter.
          <div style={{ marginTop: '1rem' }}>
            <button className="btn ghost" onClick={clearFilters}>
              Clear filters
            </button>
          </div>
        </div>
      )}
    </>
  );
}
