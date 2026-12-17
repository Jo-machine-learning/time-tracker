import { useState, type FormEvent } from 'react';
import { Moon, Sun } from 'lucide-react';
import toast from 'react-hot-toast';
import { formatApiError, supabase } from '../lib/api';
import { useTheme } from '../lib/theme';

export function LoginPage() {
  const { isDark, toggleTheme } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!supabase) {
      setError('Supabase configuration is missing. Check environment variables.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { error: authErr } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (authErr) throw new Error(authErr.message);
      toast.success('Signed in to Clock In');
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        background: 'var(--bg-app)',
      }}
    >
      <div style={{ position: 'absolute', top: 20, right: 20 }}>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          className="ci-btn ci-btn-secondary ci-btn-sm"
        >
          {isDark ? <Sun size={16} /> : <Moon size={16} />}
          <span>{isDark ? 'Light' : 'Dark'}</span>
        </button>
      </div>

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="ci-card"
        style={{ width: '100%', maxWidth: 400, padding: 32, display: 'flex', flexDirection: 'column', gap: 18 }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <img src="/logo.png" alt="Clock In" style={{ width: 44, height: 44, borderRadius: 12 }} />
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', color: 'var(--accent-text)', textTransform: 'uppercase' }}>
              Clock In
            </div>
            <h1 style={{ fontSize: 22, fontWeight: 800 }}>Admin Console</h1>
          </div>
        </div>

        <p style={{ margin: 0, fontSize: 14, color: 'var(--text-secondary)' }}>
          Sign in with your administrator or manager account to manage employees, shifts, and attendance.
        </p>

        {error && (
          <div
            role="alert"
            style={{
              padding: '10px 12px',
              borderRadius: 8,
              background: 'var(--danger-soft)',
              color: 'var(--danger)',
              fontSize: 13,
            }}
          >
            {error}
          </div>
        )}

        <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600 }}>
          Email address
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@company.com"
            className="ci-input"
          />
        </label>

        <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600 }}>
          Password
          <input
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            className="ci-input"
          />
        </label>

        <button type="submit" disabled={busy} className="ci-btn ci-btn-primary" style={{ marginTop: 4 }}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </div>
  );
}
