import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import * as api from '../../services/api';
import CustomerTypeFields from '../../components/CustomerTypeFields';
import AuthHero from '../../components/AuthHero';
import PasswordInput from '../../components/PasswordInput';
import { groupType } from '../../data/customerTypes';
import usePageStyles from '../../hooks/usePageStyles';
import authCss from '../../styles/auth.css?inline';
import doodlesCss from '../../styles/doodles.css?inline';

const STYLES = [authCss, doodlesCss];
const EMPTY = { first_name: '', last_name: '', customer_type: '', company_name: '', email: '', phone: '', password: '', confirm_password: '' };

export default function CreateAccount() {
  usePageStyles(STYLES);
  const navigate = useNavigate();
  const timer = useRef(null);

  const [form, setForm] = useState(EMPTY);
  const [invalid, setInvalid] = useState({});
  const [banner, setBanner] = useState(null); // { type: 'success' | 'error', text }
  const [busy, setBusy] = useState(false);

  // a company, school or organization also gives its name
  const group = groupType(form.customer_type);

  // stop the redirect timer if the page is closed first
  useEffect(() => () => clearTimeout(timer.current), []);

  function change(event) {
    const { name, value } = event.target;
    setForm({ ...form, [name]: value });
    setInvalid({ ...invalid, [name]: false });
  }

  async function submit(event) {
    event.preventDefault();
    setBanner(null);

    const problems = {
      first_name: !form.first_name.trim(),
      last_name: !form.last_name.trim(),
      customer_type: !form.customer_type,
      company_name: Boolean(group) && !form.company_name.trim(),
      email: !/^\S+@\S+\.\S+$/.test(form.email.trim()),
      phone: !form.phone.trim(),
      password: form.password.length < 8,
      confirm_password: !form.confirm_password || form.password !== form.confirm_password,
    };
    setInvalid(problems);
    if (Object.values(problems).some(Boolean)) return;

    setBusy(true);
    try {
      await api.register({
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        customer_type: form.customer_type,
        company_name: group ? form.company_name.trim() : '',
        email: form.email.trim(),
        phone: form.phone.trim(),
        password: form.password,
      });
      setBanner({ type: 'success', text: 'Account created successfully! Redirecting to sign in...' });
      setForm(EMPTY);
      timer.current = setTimeout(() => navigate('/login'), 2000);
    } catch (error) {
      setBanner({ type: 'error', text: error.message });
      setBusy(false);
    }
  }

  return (
    <main className="login">
      <AuthHero />

      <section className="panel">
        <form className="card form wide" onSubmit={submit} noValidate>
          <h2>Create your account</h2>
          <p className="mute">Join Threadelle and bring your designs to life.</p>

          {banner && (
            <div className={'banner ' + banner.type} role="alert">
              {banner.text}
            </div>
          )}

          {/* first and last name side by side (they stack on phones) */}
          <div className="name-row">
            <label>
              First Name
              <input type="text" name="first_name" value={form.first_name} onChange={change} placeholder="e.g. Maria" autoComplete="given-name" className={invalid.first_name ? 'invalid' : ''} />
              <small className="err">First name is required.</small>
            </label>

            <label>
              Last Name
              <input type="text" name="last_name" value={form.last_name} onChange={change} placeholder="e.g. Santos" autoComplete="family-name" className={invalid.last_name ? 'invalid' : ''} />
              <small className="err">Last name is required.</small>
            </label>
          </div>

          {/* on desktop the fields below sit in pairs, so the whole form fits the screen */}
          <div className="pair-row">
            <CustomerTypeFields values={form} onChange={change} invalid={invalid} />
          </div>

          <div className="pair-row">
            <label>
              Email Address
              <input type="email" name="email" value={form.email} onChange={change} placeholder="you@example.com" className={invalid.email ? 'invalid' : ''} />
              <small className="err">Enter a valid email address.</small>
            </label>

            <label>
              Phone Number
              <input type="tel" name="phone" value={form.phone} onChange={change} autoComplete="tel" placeholder="09XX XXX XXXX" className={invalid.phone ? 'invalid' : ''} />
              <small className="err">Phone number is required.</small>
            </label>
          </div>

          <div className="pair-row">
            <label>
              Password
              <PasswordInput name="password" value={form.password} onChange={change} placeholder="Create a password" autoComplete="new-password" className={invalid.password ? 'invalid' : ''} />
              <small className="err">Password must contain at least 8 characters.</small>
            </label>

            <label>
              Confirm Password
              <PasswordInput name="confirm_password" value={form.confirm_password} onChange={change} placeholder="Confirm your password" autoComplete="new-password" className={invalid.confirm_password ? 'invalid' : ''} />
              <small className="err">Passwords do not match.</small>
            </label>
          </div>

          <button type="submit" className="btn block" disabled={busy}>
            {busy ? 'Creating account...' : 'Create Account'}
          </button>

          <p className="mute hint">
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
        </form>
      </section>
    </main>
  );
}
