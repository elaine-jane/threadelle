import { ActiveBadge } from '../../components/StatusBadges';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Badge from '../../components/Badge';
import PageHeader from '../../components/PageHeader';
import StatCard from '../../components/StatCard';
import { useAdminData } from '../../context/AdminDataContext';
import { useToast } from '../../context/ToastContext';
import UsersNotReady from '../../components/UsersNotReady';
import useChangeRole from './useChangeRole';
import useResetPassword from './useResetPassword';
import { customerTypeLabel } from '../../data/customerTypes';
import { formatPeso, initialsOf } from '../../utils/format';
import { paidAmount } from '../../utils/orders';

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'deactivated', label: 'Deactivated' },
  { id: 'balance', label: 'With unpaid balance' },
];

// What an admin can do with customer accounts: look at them, reset a password, change the role,
// and deactivate an account. Customers fix their own details in My account. Customers sign themselves up, so there is no "Add" button.
export default function Customers() {
  const data = useAdminData();
  const toast = useToast();
  const navigate = useNavigate();
  const askResetPassword = useResetPassword();
  const askChangeRole = useChangeRole();

  // search and filter are kept in the address (?q=...&filter=...)
  const [params, setParams] = useSearchParams();
  const filter = FILTERS.some((f) => f.id === params.get('filter')) ? params.get('filter') : 'all';
  const query = params.get('q') || '';
  function setParam(key, value, defaultValue) {
    const next = new URLSearchParams(params);
    if (!value || value === defaultValue) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  }
  const clearFilters = () => setParams({}, { replace: true });

  // what each customer has ordered and paid
  const customers = data.customers.map((c) => {
    const orders = data.orders.filter((o) => o.customerId === c.id);
    const live = orders.filter((o) => o.status !== 'cancelled');
    return {
      ...c,
      orderCount: orders.length,
      paid: live.reduce((sum, o) => sum + paidAmount(data.payments, o.id), 0),
      balance: live.reduce((sum, o) => sum + o.total - paidAmount(data.payments, o.id), 0),
      lastOrder: orders.map((o) => o.date).sort().pop() || '',
    };
  });

  const text = query.trim().toLowerCase();
  const searched = customers.filter((c) => !text || [c.name, c.email, c.phone, c.companyName, c.customerType].join(' ').toLowerCase().includes(text));
  const matches = {
    all: () => true,
    active: (c) => c.active,
    deactivated: (c) => !c.active,
    balance: (c) => c.balance > 0,
  };
  const counts = Object.fromEntries(FILTERS.map((f) => [f.id, searched.filter(matches[f.id]).length]));
  const shown = searched.filter(matches[filter]).sort((a, b) => (a.active !== b.active ? (a.active ? -1 : 1) : a.name.localeCompare(b.name))); // active first
  const filtering = filter !== 'all' || query !== '';

  // UPDATE: deactivate or reactivate an account (easy to reverse, so just Undo)
  async function toggle(customer) {
    if (await data.setUserActive(customer.id, !customer.active)) {
      toast(customer.name + (customer.active ? ' was deactivated and can’t sign in.' : ' can sign in again.'), 'info', () => data.setUserActive(customer.id, customer.active));
    }
  }

  const activeCount = data.customers.filter((c) => c.active).length;
  const withBalance = customers.filter((c) => c.balance > 0).length;

  if (data.usersStatus !== 'ready') {
    return (
      <>
        <PageHeader title="Customers" />
        <UsersNotReady data={data} />
      </>
    );
  }

  return (
    <>
      <PageHeader title="Customers" />
      <div className="stack">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(190px, 100%),1fr))', gap: '1rem' }}>
          <StatCard value={data.customers.length} icon="users" label="Customers" hint="with an account" />
          <StatCard value={activeCount} icon="active" label="Active" hint={data.customers.length - activeCount + ' deactivated'} />
          <StatCard value={withBalance} icon="balance" label="With unpaid balance" hint="see Unpaid balances" />
        </div>

        <div className="card">
          <label style={{ marginTop: 0 }}>
            Search customers
            <input type="search" value={query} onChange={(e) => setParam('q', e.target.value, '')} placeholder="Name, email, phone number, company or account type" autoComplete="off" />
          </label>
          <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap', marginTop: '1rem' }} role="group" aria-label="Filter customers">
            {FILTERS.map((f) => (
              <button key={f.id} type="button" className={filter === f.id ? 'btn s' : 'btn ghost s'} aria-pressed={filter === f.id} onClick={() => setParam('filter', f.id, 'all')}>
                {f.label} <span style={{ opacity: 0.75 }}>{counts[f.id]}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="row" aria-live="polite">
          <span className="mute sm">
            Showing {shown.length} of {data.customers.length} customer{data.customers.length === 1 ? '' : 's'}
          </span>
          {filtering && (
            <button className="btn ghost s" onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </div>

        {shown.length === 0 && (
          <div className="card empty">
            <b>No customers match</b>
            Try a different search or filter.
          </div>
        )}

        {shown.map((c) => (
          <div className="card" key={c.id}>
            <div className="row" style={{ alignItems: 'flex-start' }}>
              <div style={{ display: 'flex', gap: '.9rem', alignItems: 'flex-start' }}>
                <span
                  aria-hidden="true"
                  style={{ width: '46px', height: '46px', borderRadius: '50%', display: 'grid', placeItems: 'center', flex: 'none', font: "700 1rem 'Figtree',sans-serif", background: c.active ? 'var(--tint)' : 'var(--border)', color: c.active ? 'var(--primary-dark)' : 'var(--text)' }}
                >
                  {initialsOf(c.name)}
                </span>
                <div>
                  <b>{c.name}</b>
                  {c.companyName && <div className="sm">{c.companyName}</div>}
                  <div className="mute sm">
                    {c.email} · {c.phone || 'No phone number'}
                  </div>
                  <div style={{ display: 'flex', gap: '.4rem', flexWrap: 'wrap', alignItems: 'center', marginTop: '.5rem' }}>
                    <ActiveBadge active={c.active} />
                    <Badge>{customerTypeLabel(c.customerType)}</Badge>
                    {c.balance > 0 && <Badge status="rejected">Owes {formatPeso(c.balance)}</Badge>}
                    <span className="mute sm">Joined {c.joined}</span>
                  </div>
                </div>
              </div>
              <div className="acts">
                <button className="btn ghost" aria-label={'Reset the password of ' + c.name} onClick={() => askResetPassword(c)}>
                  Reset password
                </button>
                <button className="btn ghost" aria-label={'Change the role of ' + c.name} onClick={() => askChangeRole(c)}>
                  Change role
                </button>
                <button className="btn ghost" aria-label={(c.active ? 'Deactivate ' : 'Reactivate ') + c.name} onClick={() => toggle(c)}>
                  {c.active ? 'Deactivate' : 'Reactivate'}
                </button>
              </div>
            </div>

            <div className="row" style={{ borderTop: '1px solid var(--border)', marginTop: '1rem', paddingTop: '.8rem' }}>
              <span className="sm">
                {c.orderCount === 0 ? (
                  <span className="mute">No orders yet</span>
                ) : (
                  <>
                    <b>
                      {c.orderCount} order{c.orderCount === 1 ? '' : 's'}
                    </b>{' '}
                    · Paid {formatPeso(c.paid)} · Last order {c.lastOrder}
                  </>
                )}
              </span>
              <button className="btn s" aria-label={'View orders of ' + c.name} disabled={c.orderCount === 0} onClick={() => navigate('/admin/orders?q=' + encodeURIComponent(c.name))}>
                View orders
              </button>
            </div>
            {!c.active && <p className="mute sm" style={{ marginTop: '.6rem' }}>Deactivated customers can’t sign in. Their orders stay in your records.</p>}
          </div>
        ))}
      </div>
    </>
  );
}
