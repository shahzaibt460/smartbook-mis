import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/AppContext';
import { dashboardPath, type Role } from '../types';

export default function Signup() {
  const { register } = useAuth();
  const { push } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [role, setRole] = useState<'buyer' | 'seller'>('buyer');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 6) { setError('Password must be at least 6 characters long.'); return; }
    if (password !== confirm) { setError('Passwords do not match.'); return; }
    setBusy(true);
    try {
      const user = await register(name.trim(), email.trim(), password, role);
      push('success', `Account created! Welcome to SmartBook, ${user.name.split(' ')[0]}.`);
      navigate(dashboardPath(user.role), { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign up failed. Please try again.');
    } finally { setBusy(false); }
  };

  const roleOption = (value: 'buyer' | 'seller', title: string, desc: string) => (
    <button
      key={value}
      type="button"
      className={`role-option${role === value ? ' selected' : ''}`}
      onClick={() => setRole(value)}
      aria-pressed={role === value}
    >
      {title}
      <small>{desc}</small>
    </button>
  );

  const chosen: Role = role;

  return (
    <div className="auth-wrap">
      <form className="auth-card" onSubmit={submit}>
        <div className="logo-row">
          <span className="logo-mark" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" stroke="#fff" strokeWidth="2"/><path d="M9 7h7M9 11h5" stroke="#ffd166" strokeWidth="2" strokeLinecap="round"/></svg>
          </span>
          <div>
            <h1 style={{ margin: 0 }}>Create your account</h1>
            <p className="muted small" style={{ margin: 0 }}>Join SmartBook as a {chosen}</p>
          </div>
        </div>

        {error && <div className="alert alert-error" role="alert">{error}</div>}

        <div className="field">
          <label>I am registering as</label>
          <div className="role-picker">
            {roleOption('buyer', '🛒 Buyer / Reader', 'Shop, read, exchange')}
            {roleOption('seller', '🏪 Seller', 'Publish & sell books')}
          </div>
        </div>

        <div className="field">
          <label htmlFor="name">Full Name</label>
          <input id="name" className="input" required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Ayesha Khan" />
        </div>
        <div className="field">
          <label htmlFor="email">Email / Gmail</label>
          <input id="email" type="email" className="input" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@gmail.com" />
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input id="password" type="password" className="input" required minLength={6} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" />
        </div>
        <div className="field">
          <label htmlFor="confirm">Confirm Password</label>
          <input id="confirm" type="password" className="input" required autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Repeat your password" />
        </div>

        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? 'Creating account…' : `Sign Up as ${role === 'buyer' ? 'Buyer' : 'Seller'}`}
        </button>

        <p className="small muted text-center mt-4">
          Already have an account? <Link to="/login">Log in →</Link>
        </p>
        <p className="small muted text-center" style={{ margin: 0 }}>
          Passwords are hashed in SQLite. Your account appears instantly in the Admin MIS monitor.
        </p>
      </form>
    </div>
  );
}
