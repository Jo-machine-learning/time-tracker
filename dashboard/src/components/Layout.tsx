import {
  BarChart3,
  CalendarClock,
  Clock,
  Coffee,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { supabase } from '../lib/api';
import { useTheme } from '../lib/theme';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/employees', label: 'Employees', icon: Users },
  { to: '/entries', label: 'Time Entries', icon: Clock },
  { to: '/shifts', label: 'Shifts', icon: CalendarClock },
  { to: '/reports', label: 'Reports', icon: BarChart3 },
  { to: '/break-rules', label: 'Break Rules', icon: Coffee },
];

export function Layout({
  user,
  title,
  children,
}: {
  user: { name?: string; email?: string; role?: string } | null;
  title: string;
  children: ReactNode;
}) {
  const { isDark, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="ci-shell">
      <aside className="ci-sidebar" aria-label="Primary navigation">
        <div className="ci-brand">
          <img src="/logo.png" alt="Clock In logo" />
          <div>
            <div className="ci-brand-title">Clock In</div>
            <div className="ci-brand-sub">Admin Console</div>
          </div>
        </div>

        <nav className="ci-nav">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) => `ci-nav-link ${isActive ? 'active' : ''}`}
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="ci-sidebar-footer">
          <div style={{ padding: '0 4px' }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: '#ffffff' }}>{user?.name || 'Administrator'}</div>
            <div style={{ fontSize: 12, color: 'var(--text-sidebar-muted)', wordBreak: 'break-all' }}>{user?.email}</div>
          </div>
          <button
            type="button"
            onClick={() => void supabase?.auth.signOut()}
            className="ci-btn ci-btn-secondary ci-btn-sm"
            style={{ justifyContent: 'flex-start', background: 'rgba(255,255,255,0.08)', color: '#fff', borderColor: 'rgba(255,255,255,0.12)' }}
          >
            <LogOut size={15} />
            Sign out
          </button>
        </div>
      </aside>

      <div className="ci-main">
        <header className="ci-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="ci-btn ci-btn-secondary ci-btn-sm"
              style={{ display: 'none' }}
            >
              {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
            <h1 style={{ fontSize: 18, fontWeight: 700 }}>{title}</h1>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span className="ci-badge ci-badge-success">
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'currentColor' }} />
              Live
            </span>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="ci-btn ci-btn-secondary ci-btn-sm"
            >
              {isDark ? <Sun size={16} /> : <Moon size={16} />}
              <span>{isDark ? 'Light' : 'Dark'}</span>
            </button>
          </div>
        </header>

        <main className="ci-content">{children}</main>
      </div>
    </div>
  );
}
