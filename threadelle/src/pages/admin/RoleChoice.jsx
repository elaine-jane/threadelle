import { useState } from 'react';
import { sameEmail } from '../../utils/format';

// What each role can do, shown in the popup
const ROLES = [
  { id: 'customer', label: 'Customer', text: 'Places orders, uploads designs and pays. Uses the customer portal.' },
  { id: 'staff', label: 'Staff', text: 'Handles orders, checks designs and payments, answers messages.' },
  { id: 'admin', label: 'Admin', text: 'Everything staff can do, plus sales, prices and accounts (like this page).' },
];

// The choices inside the popup. Giving staff or admin access also asks for the person's email,
// so the admin is sure it is the right account. (The popup reads the inputs by their names.)
export default function RoleChoice({ account, current }) {
  const [role, setRole] = useState(current);
  const [email, setEmail] = useState('');
  const needsEmail = role !== 'customer' && role !== current;

  return (
    <>
      <fieldset aria-label="Role" style={{ border: 0, padding: 0, margin: '.6rem 0 0', display: 'grid', gap: '.5rem' }}>
        {ROLES.map((r) => (
          <label key={r.id} className="chk" style={{ alignItems: 'flex-start', margin: 0 }}>
            <input type="radio" name="role" value={r.id} checked={role === r.id} onChange={() => setRole(r.id)} />
            <span>
              <b>{r.label}</b>
              {r.id === current && <span className="mute sm"> (now)</span>}
              <br />
              <span className="mute sm">{r.text}</span>
            </span>
          </label>
        ))}
      </fieldset>

      {needsEmail && (
        <label>
          To confirm, type {account.name}’s email
          <input name="confirm_email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" />
          <small className="mute">
            {email && sameEmail(email, account.email) ? '✓ Matches this account.' : 'This makes sure you give ' + (role === 'admin' ? 'admin' : 'staff') + ' access to the right person.'}
          </small>
        </label>
      )}
    </>
  );
}
