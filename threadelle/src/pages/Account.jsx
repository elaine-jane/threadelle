import { useEffect, useState } from 'react';
import CustomerTypeFields from '../components/CustomerTypeFields';
import PageHeader from '../components/PageHeader';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { groupType } from '../data/customerTypes';
import * as api from '../services/api';

// "My account" for every role: edit your name, email and phone, and change your password.
export default function Account() {
  const { user, updateUser } = useAuth();
  const toast = useToast();
  const isCustomer = user.role === 'customer';

  // the form's fields, filled from what we got at sign-in (and then from the database)
  const fromUser = (u) => ({ first_name: u.first_name || '', last_name: u.last_name || '', email: u.email || '', phone: u.phone || '', customer_type: u.customer_type || '', company_name: u.company_name || '' });
  const [profile, setProfile] = useState(() => fromUser(user));
  const [hasType, setHasType] = useState(false); // a type was chosen before, so it can be changed but not emptied
  const [joined, setJoined] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState('');

  const emptyPasswords = { current: '', next: '', again: '' };
  const [passwords, setPasswords] = useState(emptyPasswords);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');

  // load the newest details from the database (they may have been changed by an admin)
  useEffect(() => {
    let alive = true;
    api
      .getProfile()
      .then(({ user: u }) => {
        if (!alive) return;
        setProfile(fromUser(u));
        setHasType(Boolean(u.customer_type));
        setJoined(u.joined);
      })
      .catch(() => {}); // keep what we got at sign-in
    return () => {
      alive = false;
    };
  }, []);

  const changeProfile = (e) => setProfile({ ...profile, [e.target.name]: e.target.value });
  const changePasswords = (e) => setPasswords({ ...passwords, [e.target.name]: e.target.value });

  async function saveProfile(e) {
    e.preventDefault();
    const first = profile.first_name.trim();
    const last = profile.last_name.trim();
    const email = profile.email.trim();
    const phone = profile.phone.trim();
    if (!first) return setProfileError('Enter your first name.');
    if (!last) return setProfileError('Enter your last name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setProfileError('Enter a valid email, like name@example.com.');
    if (isCustomer && phone.replace(/\D/g, '').length < 10) return setProfileError('Enter a phone number with at least 10 digits.');
    const group = isCustomer && groupType(profile.customer_type);
    const company = profile.company_name.trim();
    if (group && !company) return setProfileError('Enter the name of your ' + group.id + '.');

    setProfileError('');
    setSavingProfile(true);
    try {
      const { user: saved } = await api.updateProfile({ first_name: first, last_name: last, email, phone, ...(isCustomer && { customer_type: profile.customer_type, company_name: group ? company : '' }) });
      updateUser({ name: saved.name, first_name: saved.first_name, last_name: saved.last_name, email: saved.email, phone: saved.phone });
      setProfile(fromUser(saved));
      setHasType(Boolean(saved.customer_type));
      toast('Your details were saved.', 'success');
    } catch (err) {
      setProfileError(err.message);
    } finally {
      setSavingProfile(false);
    }
  }

  async function savePassword(e) {
    e.preventDefault();
    if (!passwords.current) return setPasswordError('Enter your current password.');
    if (passwords.next.length < 8) return setPasswordError('The new password needs at least 8 characters.');
    if (passwords.next !== passwords.again) return setPasswordError('The two new passwords do not match.');

    setPasswordError('');
    setSavingPassword(true);
    try {
      await api.changePassword(passwords.current, passwords.next);
      setPasswords(emptyPasswords);
      toast('Password changed. Use the new one next time you sign in.', 'success');
    } catch (err) {
      setPasswordError(err.message);
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <>
      <PageHeader title="My account" />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(300px, 100%),1fr))', gap: '1rem', alignItems: 'start' }}>
        <form className="card" onSubmit={saveProfile} noValidate>
          <h3>Your details</h3>
          <p className="mute sm">{joined ? 'Member since ' + joined : 'Change how we reach you.'}</p>
          <div className="r2">
            <label>
              First name
              <input name="first_name" value={profile.first_name} onChange={changeProfile} autoComplete="given-name" />
            </label>
            <label>
              Last name
              <input name="last_name" value={profile.last_name} onChange={changeProfile} autoComplete="family-name" />
            </label>
          </div>
          <label>
            Email <span className="mute sm">(you sign in with this)</span>
            <input name="email" type="email" value={profile.email} onChange={changeProfile} autoComplete="email" />
          </label>
          <label>
            Phone number {!isCustomer && <span className="mute sm">(optional)</span>}
            <input name="phone" type="tel" value={profile.phone} onChange={changeProfile} autoComplete="tel" />
          </label>
          {isCustomer && <CustomerTypeFields values={profile} onChange={changeProfile} emptyLabel={hasType ? null : 'Choose one'} />}
          {profileError && (
            <p className="note bad" role="alert" style={{ marginTop: '1rem' }}>
              {profileError}
            </p>
          )}
          <button className="btn" style={{ marginTop: '1rem' }} disabled={savingProfile}>
            {savingProfile ? 'Saving…' : 'Save details'}
          </button>
        </form>

        <form className="card" onSubmit={savePassword} noValidate>
          <h3>Change password</h3>
          <p className="mute sm">Your other devices will be signed out. This one stays signed in.</p>
          <label>
            Current password
            <input name="current" type="password" value={passwords.current} onChange={changePasswords} autoComplete="current-password" />
          </label>
          <label>
            New password <span className="mute sm">(at least 8 characters)</span>
            <input name="next" type="password" value={passwords.next} onChange={changePasswords} autoComplete="new-password" />
          </label>
          <label>
            Type the new password again
            <input name="again" type="password" value={passwords.again} onChange={changePasswords} autoComplete="new-password" />
          </label>
          {passwordError && (
            <p className="note bad" role="alert" style={{ marginTop: '1rem' }}>
              {passwordError}
            </p>
          )}
          <button className="btn" style={{ marginTop: '1rem' }} disabled={savingPassword}>
            {savingPassword ? 'Saving…' : 'Change password'}
          </button>
        </form>
      </div>
    </>
  );
}
