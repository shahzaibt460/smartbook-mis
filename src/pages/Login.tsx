import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/AppContext';
import { dashboardPath } from '../types';

export default function Login() {
  const { login } = useAuth();
  const { push } = useToast();
  const navigate = useNavigate();
  const location = useLocation() as { state?: { from?: string } };
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const user = await login(email.trim(), password);
      push('success', `Welcome back, ${user.name.split(' ')[0]}! You are logged in as ${user.role}.`);
      const from = location.state?.from;
      if (from && from !== '/login') navigate(from, { replace: true });
      else navigate(dashboardPath(user.role), { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed. Please try again.');
    } finally { setBusy(false); }
  };

  return (
    <div className="auth-wrap">
      <form className="auth-card" onSubmit={submit}>
        <div className="logo-row">
          <span className="logo-mark" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" stroke="#fff" strokeWidth="2"/><path d="M9 7h7M9 11h5" stroke="#ffd166" strokeWidth="2" strokeLinecap="round"/></svg>
          </span>
          <div>
            <h1 style={{ margin: 0 }}>Welcome back</h1>
            <p className="muted small" style={{ margin: 0 }}>Log in to SmartBook</p>
          </div>
        </div>

        {error && <div className="alert alert-error" role="alert">{error}</div>}

        <div className="field">
          <label htmlFor="email">Email / Gmail</label>
          <input id="email" type="email" className="input" required autoComplete="email"
            value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@gmail.com" />
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input id="password" type="password" className="input" required autoComplete="current-password"
            value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Your password" />
        </div>

        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? 'Logging in…' : 'Login'}
        </button>

        <p className="small muted text-center mt-4">
          New to SmartBook? <Link to="/signup">Create an account →</Link>
        </p>
        <div className="alert alert-info mt-4" style={{ marginBottom: 0 }}>
          <b>Seeded accounts:</b> System Admin <span style={{ fontFamily: 'monospace' }}>admin@smartbook.com</span> / <span style={{ fontFamily: 'monospace' }}>Admin@1234</span> · Official Store seller <span style={{ fontFamily: 'monospace' }}>seller@smartbook.com</span> / <span style={{ fontFamily: 'monospace' }}>Seller@1234</span>. New Buyers/Sellers can also register below.
        </div>
      </form>
    </div>
  );
}
