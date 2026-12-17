import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { AlertCircle, Clock, Flame, Users } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { EmptyState, ErrorBanner, LoadingCards, StatusBadge } from '../components/ui';
import { apiFetch, formatApiError, supabase } from '../lib/api';

interface DashboardMetrics {
  clockedInNow: number;
  hoursThisWeek: number;
  overtimeThisWeek: number;
  lateToday: number;
}

interface LivePerson {
  userId: string;
  name: string;
  since: string;
  onBreak: boolean;
}

interface ReportSummary {
  rows: { period: string; workMinutes: number; overtimeMinutes: number }[];
}

interface TimeEntryRow {
  id: string;
  clock_in: string;
  clock_out: string | null;
  status: string;
  employee?: { name?: string };
}

export function OverviewPage() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const client = supabase;
    if (!client) return;

    // Keep the dashboard in sync with clock-in/out and break changes while it
    // is open. The periodic query refresh below remains as a reconnect fallback.
    const refreshAttendance = () => {
      void queryClient.invalidateQueries({ queryKey: ['live-attendance'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-metrics'] });
      void queryClient.invalidateQueries({ queryKey: ['recent-entries'] });
    };

    const channel = client
      .channel('dashboard-live-attendance')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'time_entries' }, refreshAttendance)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'breaks' }, refreshAttendance)
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [queryClient]);

  const metrics = useQuery({
    queryKey: ['dashboard-metrics'],
    queryFn: () => apiFetch<DashboardMetrics>('/reports/dashboard'),
    refetchInterval: 30_000,
  });

  const live = useQuery({
    queryKey: ['live-attendance'],
    queryFn: () => apiFetch<LivePerson[]>('/reports/live'),
    refetchInterval: 30_000,
  });

  const summary = useQuery({
    queryKey: ['overview-chart'],
    queryFn: () => {
      const to = new Date();
      const from = new Date(to.getTime() - 6 * 86_400_000);
      return apiFetch<ReportSummary>(
        `/reports/summary?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}&groupBy=day`,
      );
    },
  });

  const recent = useQuery({
    queryKey: ['recent-entries'],
    queryFn: () => apiFetch<{ data: TimeEntryRow[] }>('/time-entries?page=1&pageSize=6'),
  });

  const chartData = (summary.data?.rows ?? []).map((r) => ({
    day: r.period.slice(5),
    hours: Math.round((r.workMinutes / 60) * 10) / 10,
  }));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {metrics.isError && <ErrorBanner message={formatApiError(metrics.error)} onRetry={() => void metrics.refetch()} />}

      {metrics.isLoading ? (
        <LoadingCards count={4} />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 16 }}>
          <MetricCard icon={<Users size={20} />} label="Clocked in now" value={metrics.data?.clockedInNow ?? 0} />
          <MetricCard icon={<Clock size={20} />} label="Hours this week" value={`${metrics.data?.hoursThisWeek ?? 0}h`} />
          <MetricCard icon={<Flame size={20} />} label="Overtime this week" value={`${metrics.data?.overtimeThisWeek ?? 0}h`} />
          <MetricCard icon={<AlertCircle size={20} />} label="Late arrivals today" value={metrics.data?.lateToday ?? 0} />
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20 }}>
        <section className="ci-card">
          <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16 }}>Hours worked (last 7 days)</h2>
          {chartData.length === 0 ? (
            <EmptyState title="No completed shifts yet" description="Completed time entries from the past 7 days will appear here." />
          ) : (
            <div style={{ width: '100%', height: 240 }}>
              <ResponsiveContainer>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                  <XAxis dataKey="day" stroke="var(--text-muted)" fontSize={12} />
                  <YAxis stroke="var(--text-muted)" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-color)',
                      borderRadius: 8,
                      color: 'var(--text-primary)',
                    }}
                  />
                  <Bar dataKey="hours" fill="var(--accent)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="ci-card">
          <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16 }}>Live attendance</h2>
          {live.isError && <ErrorBanner message={formatApiError(live.error)} onRetry={() => void live.refetch()} />}
          {!live.isLoading && (live.data?.length ?? 0) === 0 ? (
            <EmptyState title="No one clocked in" description="Employees currently on shift will appear here in real time." />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {(live.data ?? []).map((p) => (
                <div
                  key={p.userId}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 12px',
                    borderRadius: 10,
                    background: 'var(--bg-surface-alt)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{p.name}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      Since {new Date(p.since).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                  <span className={`ci-badge ${p.onBreak ? 'ci-badge-warning' : 'ci-badge-success'}`}>
                    {p.onBreak ? 'On break' : 'Working'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="ci-card">
        <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 14 }}>Recent time entries</h2>
        {(recent.data?.data?.length ?? 0) === 0 ? (
          <EmptyState title="No recent entries" description="Time entries will appear here once employees clock in." />
        ) : (
          <div className="ci-table-wrap">
            <table className="ci-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Clock in</th>
                  <th>Clock out</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {(recent.data?.data ?? []).map((row) => (
                  <tr key={row.id}>
                    <td style={{ fontWeight: 600 }}>{row.employee?.name ?? '—'}</td>
                    <td>{new Date(row.clock_in).toLocaleString()}</td>
                    <td>{row.clock_out ? new Date(row.clock_out).toLocaleString() : 'Active'}</td>
                    <td>
                      <StatusBadge status={row.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function MetricCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string | number }) {
  return (
    <div className="ci-card" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
      <div
        style={{
          width: 44,
          height: 44,
          borderRadius: 12,
          background: 'var(--accent-soft)',
          color: 'var(--accent-text)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        {icon}
      </div>
      <div>
        <div style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 500 }}>{label}</div>
        <div style={{ fontSize: 24, fontWeight: 800, fontFamily: 'Manrope, sans-serif' }}>{value}</div>
      </div>
    </div>
  );
}
