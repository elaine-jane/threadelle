import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { HOME_PATHS, useAuth } from '../../context/AuthContext';
import AuthHero from '../../components/AuthHero';
import PasswordInput from '../../components/PasswordInput';
import usePageStyles from '../../hooks/usePageStyles';
import authCss from '../../styles/auth.css?inline';
import doodlesCss from '../../styles/doodles.css?inline';

const STYLES = [authCss, doodlesCss];

export default function Login() {
  usePageStyles(STYLES);
  const { user, login } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({ email: '', password: '' });
  const [invalid, setInvalid] = useState({});
  const [banner, setBanner] = useState('');
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);

  // already signed in? go to your dashboard
  if (user) return <Navigate to={HOME_PATHS[user.role] || '/login'} replace />;

  function change(event) {
    const { name, value } = event.target;
    setForm({ ...form, [name]: value });
    setInvalid({ ...invalid, [name]: false }); // remove the red border while typing
  }

  async function submit(event) {
    event.preventDefault();
    setBanner('');

    const problems = {
      email: !/^\S+@\S+\.\S+$/.test(form.email.trim()),
      password: !form.password,
    };
    setInvalid(problems);
    if (problems.email || problems.password) return;

    setBusy(true);
    try {
      const signedIn = await login(form.email.trim(), form.password);
      navigate(HOME_PATHS[signedIn.role]);
    } catch (error) {
      setBanner(error.message);
      setBusy(false);
    }
  }

  return (
    <main className="login">
      <AuthHero />

      <section className="panel">
        <form className="card form" onSubmit={submit} noValidate>
          <h2>Welcome back</h2>
          <p className="mute">Sign in to continue to Threadelle.</p>

          {banner && (
            <div className="banner" role="alert">
              {banner}
            </div>
          )}

          <label>
            Email Address
            <input type="email" name="email" value={form.email} onChange={change} placeholder="you@example.com" autoComplete="username" className={invalid.email ? 'invalid' : ''} />
            <small className="err">Enter a valid email address.</small>
          </label>

          <label>
            Password
            <PasswordInput name="password" value={form.password} onChange={change} placeholder="Enter your password" autoComplete="current-password" className={invalid.password ? 'invalid' : ''} />
            <small className="err">Password is required.</small>
          </label>

          {/* Forgot password: the shop's admin sets a temporary password (no email is sent) */}
          <p className="mute sm" style={{ textAlign: 'right', marginTop: '.4rem' }}>
            <button
              type="button"
              onClick={() => setForgot(!forgot)}
              aria-expanded={forgot}
              style={{ background: 'none', border: 0, padding: 0, font: 'inherit', color: '#8b5361', textDecoration: 'underline', cursor: 'pointer' }}
            >
              Forgot password?
            </button>
          </p>
          {forgot && (
            <div className="banner success" role="status">
              Contact Threadelle with the email you signed up with. An admin will give you a temporary password. After you sign in, change it in <b>My account</b>.
            </div>
          )}

          <button type="submit" className="btn block" disabled={busy}>
            {busy ? 'Signing in...' : 'Sign in'}
          </button>

          <p className="mute hint">
            Don't have an account? <Link to="/create-account">Create Account</Link>
          </p>
        </form>
      </section>
    </main>
  );
}
