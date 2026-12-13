import { initialsOf } from '../../utils/format';
import Icon from '../../components/Icon';
import { ActiveBadge } from '../../components/StatusBadges';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Badge from '../../components/Badge';
import PageHeader from '../../components/PageHeader';
import UsersNotReady from '../../components/UsersNotReady';
import useChangeRole from './useChangeRole';
import useResetPassword from './useResetPassword';
import { useAdminData } from '../../context/AdminDataContext';
import { useAuth } from '../../context/AuthContext';
import { useModal } from '../../context/ModalContext';
import { useToast } from '../../context/ToastContext';

// "Last sign-in" text from the server's date (null = never signed in)
function lastText(iso) {
  if (!iso) return 'Never signed in';
  const d = new Date(iso);
  const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const days = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 86400000);
  if (days === 0) return 'Today, ' + time;
  if (days === 1) return 'Yesterday, ' + time;
  return d.toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' });
}

export default function Team() {
  const data = useAdminData();
  const { user } = useAuth();
  const modal = useModal();
  const toast = useToast();
  const navigate = useNavigate();
  const askResetPassword = useResetPassword();
  const askChangeRole = useChangeRole();
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('all');

  // staff and admin accounts from the database ('staff' / 'admin' are shown as 'Staff' / 'Admin')
  const team = data.team.map((m) => ({ ...m, role: m.role === 'admin' ? 'Admin' : 'Staff', last: lastText(m.lastLogin) }));
  const isYou = (m) => m.id === Number(user.user_id) || m.email.toLowerCase() === String(user.email).toLowerCase();
  const activeAdmins = team.filter((m) => m.role === 'Admin' && m.active).length;

  // Why can't this member be deactivated or removed? ('' means they can)
  function protectedReason(m) {
    if (isYou(m)) return 'You can’t deactivate or remove your own account.';
    if (m.role === 'Admin' && m.active && activeAdmins === 1) return 'At least one active admin is required.';
    return '';
  }

  // UPDATE: deactivate / reactivate (easy to reverse, so no confirmation, just Undo)
  async function toggle(member) {
    if (member.active && protectedReason(member)) return toast(protectedReason(member), 'error');
    if (await data.setUserActive(member.id, !member.active)) {
      toast(member.name + (member.active ? ' was deactivated and can’t sign in.' : ' can sign in again.'), 'info', () => data.setUserActive(member.id, member.active));
    }
  }

  // DELETE: asks first. "Keep member" comes first and gets the focus.
  function askRemove(member) {
    if (protectedReason(member)) return toast(protectedReason(member), 'error');
    modal.open({
      title: 'Remove ' + member.name + '?',
      danger: true,
      ok: 'Remove member',
      no: 'Keep member',
      body: (
        <>
          <p className="mute">They will lose access to the dashboard right away. Their past work on orders stays in your records.</p>
          <p className="mute" style={{ marginTop: '.6rem' }}>
            Not sure? <b>Deactivate</b> instead. It can be undone any time.
          </p>
        </>
      ),
      async onOk() {
        if (await data.deleteUser(member.id)) toast(member.name + ' was removed.', 'info');
      },
    });
  }

  const q = search.trim().toLowerCase();
  const shown = team
    .filter((m) => (!q || m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q)) && (role === 'all' || m.role === role))
    .sort((a, b) => (a.active !== b.active ? (a.active ? -1 : 1) : a.name.localeCompare(b.name))); // active members first
  const activeCount = team.filter((m) => m.active).length;

  if (data.usersStatus !== 'ready') {
    return (
      <>
        <PageHeader title="Team" />
        <UsersNotReady data={data} />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Team"
        cta={
          <button className="btn ghost" onClick={() => navigate('/admin/customers')}>
            Go to Customers
          </button>
        }
      />
      <div className="stack">
        <p className="mute">
          {team.length} member{team.length === 1 ? '' : 's'} · {activeCount} active · {activeAdmins} admin{activeAdmins === 1 ? '' : 's'}
        </p>
        {/* everyone signs up the same way; an admin then decides who is staff or an admin */}
        <p className="note" style={{ marginTop: 0 }}>
          To add someone to the team, ask them to create an account on the sign-up page. They appear on the <b>Customers</b> page; use <b>Change role</b> there to make
          them staff or an admin.
        </p>

        <div className="card">
          <div className="r2" style={{ gridTemplateColumns: '2fr 1fr', alignItems: 'end' }}>
            <label style={{ marginTop: 0 }}>
              Search by name or email
              <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="e.g. Maria or @threadelle.com" autoComplete="off" />
            </label>
            <label style={{ marginTop: 0 }}>
              Role
              <select value={role} onChange={(e) => setRole(e.target.value)}>
                <option value="all">All roles</option>
                <option value="Admin">Admins</option>
                <option value="Staff">Staff</option>
              </select>
            </label>
          </div>
        </div>

        <div className="stack" aria-live="polite">
          {team.length === 0 && (
            <div className="card empty">
              <b>No team members yet</b>
              Make someone staff with Change role on the Customers page.
            </div>
          )}
          {team.length > 0 && shown.length === 0 && (
            <div className="card empty">
              <b>No one matches your search</b>
              <button
                className="btn ghost"
                style={{ marginTop: '.6rem' }}
                onClick={() => {
                  setSearch('');
                  setRole('all');
                }}
              >
                Clear search and filters
              </button>
            </div>
          )}
          {shown.map((m) => {
            const reason = protectedReason(m);
            return (
              <div className="card" key={m.id}>
                <div className="row" style={{ alignItems: 'flex-start' }}>
                  <div style={{ display: 'flex', gap: '.9rem', alignItems: 'flex-start' }}>
                    <span
                      aria-hidden="true"
                      style={{ width: '46px', height: '46px', borderRadius: '50%', display: 'grid', placeItems: 'center', flex: 'none', font: "700 1rem 'Figtree',sans-serif", background: m.active ? 'var(--tint)' : 'var(--border)', color: m.active ? 'var(--primary-dark)' : 'var(--text)' }}
                    >
                      {initialsOf(m.name)}
                    </span>
                    <div>
                      <b>{m.name}</b> {isYou(m) && <Badge status="approved">You</Badge>}
                      <div className="mute sm">{m.email}</div>
                      <div style={{ display: 'flex', gap: '.4rem', flexWrap: 'wrap', alignItems: 'center', marginTop: '.5rem' }}>
                        <span className="badge" style={m.role === 'Admin' ? undefined : { background: 'var(--primary)', color: 'var(--on-primary)' }}>
                          {m.role}
                        </span>
                        <ActiveBadge active={m.active} />
                        <span className="mute sm">Last sign-in: {m.last}</span>
                      </div>
                    </div>
                  </div>
                  <div className="acts">
                    {!isYou(m) && (
                      <button className="btn ghost" aria-label={'Reset the password of ' + m.name} onClick={() => askResetPassword(m)}>
                        Reset password
                      </button>
                    )}
                    {!isYou(m) && (
                      <button className="btn ghost" aria-label={'Change the role of ' + m.name} disabled={!!reason} title={reason} onClick={() => askChangeRole(m)}>
                        Change role
                      </button>
                    )}
                    <button className="btn ghost" aria-label={(m.active ? 'Deactivate ' : 'Reactivate ') + m.name} disabled={m.active && !!reason} title={m.active ? reason : ''} onClick={() => toggle(m)}>
                      {m.active ? 'Deactivate' : 'Reactivate'}
                    </button>
                  </div>
                </div>
                <div className="row" style={{ borderTop: '1px solid var(--border)', marginTop: '1rem', paddingTop: '.8rem' }}>
                  <span className="mute sm">{reason || (m.active ? 'Removing a member blocks their sign-in.' : 'Deactivated members can’t sign in.')}</span>
                  <button className="btn danger" aria-label={'Remove ' + m.name} disabled={!!reason} title={reason} onClick={() => askRemove(m)}>
                    <Icon name="trash" /> Remove
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <RoleHistory changes={data.roleChanges} />
      </div>
    </>
  );
}

const ROLE_NAMES = { customer: 'Customer', staff: 'Staff', admin: 'Admin' };

// Who changed whose role, newest first (the role_changes table). Folded away until opened.
function RoleHistory({ changes }) {
  return (
    <details className="card">
      <summary style={{ cursor: 'pointer' }}>
        <b>Role history</b> <span className="mute sm">· {changes.length === 0 ? 'no changes yet' : changes.length + ' change' + (changes.length === 1 ? '' : 's')}</span>
      </summary>
      {changes.length === 0 ? (
        <p className="mute sm" style={{ marginTop: '.7rem' }}>
          Every time an admin uses Change role, it shows up here.
        </p>
      ) : (
        <ul style={{ listStyle: 'none', margin: '.7rem 0 0', padding: 0 }}>
          {changes.map((c) => (
            <li key={c.id} className="row" style={{ padding: '.55rem 0', borderTop: '1px solid var(--border)', gap: '.6rem' }}>
              <span>
                <b>{c.name}</b> <span className="mute sm">{c.email}</span>
                <br />
                {ROLE_NAMES[c.from]} → <b>{ROLE_NAMES[c.to]}</b> <span className="mute sm">· by {c.by}</span>
              </span>
              <span className="mute sm" style={{ whiteSpace: 'nowrap' }}>
                {lastText(c.at)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}
