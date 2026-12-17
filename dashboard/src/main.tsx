import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Toaster } from 'react-hot-toast';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Layout } from './components/Layout';
import { apiFetch, supabase } from './lib/api';
import { ThemeProvider } from './lib/theme';
import { BreakRulesPage } from './pages/BreakRulesPage';
import { EmployeesPage } from './pages/EmployeesPage';
import { EntriesPage } from './pages/EntriesPage';
import { LoginPage } from './pages/LoginPage';
import { OverviewPage } from './pages/OverviewPage';
import { ReportsPage } from './pages/ReportsPage';
import { ShiftsPage } from './pages/ShiftsPage';
import './styles.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 15_000 },
  },
});

const PAGE_TITLES: Record<string, string> = {
  '/': 'Overview',
  '/employees': 'Employees & Accounts',
  '/entries': 'Time Entries',
  '/shifts': 'Shifts',
  '/reports': 'Reports',
  '/break-rules': 'Break Rules',
};

function AppRouter() {
  const [sessionReady, setSessionReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const location = useLocation();

  useEffect(() => {
    if (!supabase) {
      setSessionReady(true);
      return;
    }
    void supabase.auth.getSession().then(({ data }) => {
      setSignedIn(Boolean(data.session));
      setSessionReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setSignedIn(Boolean(session));
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const me = useQuery({
    queryKey: ['auth-me'],
    queryFn: () => apiFetch<{ id: string; name: string; email: string; role: string }>('/auth/me'),
    enabled: signedIn,
  });

  if (!sessionReady) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
        Loading Clock In…
      </div>
    );
  }

  if (!signedIn) return <LoginPage />;

  const title = PAGE_TITLES[location.pathname] ?? 'Clock In';

  return (
    <Layout user={me.data ?? null} title={title}>
      <Routes>
        <Route path="/" element={<OverviewPage />} />
        <Route path="/employees" element={<EmployeesPage currentUserId={me.data?.id} />} />
        <Route path="/entries" element={<EntriesPage />} />
        <Route path="/shifts" element={<ShiftsPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/break-rules" element={<BreakRulesPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AppRouter />
          <Toaster position="top-right" />
        </BrowserRouter>
      </QueryClientProvider>
    </ThemeProvider>
  </StrictMode>,
);
