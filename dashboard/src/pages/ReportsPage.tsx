import { useQuery } from '@tanstack/react-query';
import { BarChart3, Download } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { EmptyState, ErrorBanner } from '../components/ui';
import { API_URL, apiFetch, formatApiError, supabase } from '../lib/api';

interface ReportSummary {
  totals: { workMinutes: number; breakMinutes: number; overtimeMinutes: number; lateCount: number; entries: number };
  rows: { period: string; workMinutes: number; breakMinutes: number; overtimeMinutes: number; lateCount: number; entries: number }[];
  byEmployee: { userId: string; name: string; workMinutes: number; breakMinutes: number; overtimeMinutes: number; lateCount: number; entries: number }[];
}

export function ReportsPage() {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());
  const todayCivil = new Date(`${today}T00:00:00Z`);
  todayCivil.setUTCDate(todayCivil.getUTCDate() - 7);
  const weekAgo = todayCivil.toISOString().slice(0, 10);
  const [from, setFrom] = useState(weekAgo);
  const [to, setTo] = useState(today);
  const [exporting, setExporting] = useState(false);

  const report = useQuery({
    queryKey: ['report-summary', from, to],
    queryFn: () =>
      apiFetch<ReportSummary>(
        `/reports/summary?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&groupBy=day`,
      ),
  });

  async function handleExport() {
    if (!supabase) return;
    setExporting(true);
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token ?? '';
      const res = await fetch(
        `${API_URL}/reports/export?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&groupBy=day`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (!res.ok) throw new Error('Could not export CSV report');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `clockin-report-${from}_${to}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Report exported');
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setExporting(false);
    }
  }

  const totals = report.data?.totals;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="ci-card" style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, fontWeight: 600 }}>
            From
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="ci-input" />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, fontWeight: 600 }}>
            To
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="ci-input" />
          </label>
        </div>
        <button type="button" onClick={() => void handleExport()} disabled={exporting} className="ci-btn ci-btn-primary">
          <Download size={16} />
          {exporting ? 'Exporting…' : 'Export CSV'}
        </button>
      </div>

      {report.isError && <ErrorBanner message={formatApiError(report.error)} onRetry={() => void report.refetch()} />}

      {totals && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
          <div className="ci-card">
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Total work</div>
            <div style={{ fontSize: 22, fontWeight: 800 }}>{(totals.workMinutes / 60).toFixed(1)}h</div>
          </div>
          <div className="ci-card">
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Total breaks</div>
            <div style={{ fontSize: 22, fontWeight: 800 }}>{Math.round(totals.breakMinutes)}m</div>
          </div>
          <div className="ci-card">
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Overtime</div>
            <div style={{ fontSize: 22, fontWeight: 800 }}>{Math.round(totals.overtimeMinutes)}m</div>
          </div>
          <div className="ci-card">
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Late arrivals</div>
            <div style={{ fontSize: 22, fontWeight: 800 }}>{totals.lateCount}</div>
          </div>
          <div className="ci-card">
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Completed entries</div>
            <div style={{ fontSize: 22, fontWeight: 800 }}>{totals.entries}</div>
          </div>
        </div>
      )}

      <div className="ci-card" style={{ padding: 0 }}>
        {(report.data?.rows.length ?? 0) === 0 ? (
          <EmptyState icon={<BarChart3 size={24} />} title="No report data" description="No completed time entries in this date range." />
        ) : (
          <div className="ci-table-wrap">
            <table className="ci-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Work hours</th>
                  <th>Breaks (min)</th>
                  <th>Overtime (min)</th>
                  <th>Late arrivals</th>
                  <th>Entries</th>
                </tr>
              </thead>
              <tbody>
                {(report.data?.rows ?? []).map((row) => (
                  <tr key={row.period}>
                    <td style={{ fontWeight: 600 }}>{row.period}</td>
                    <td>{(row.workMinutes / 60).toFixed(2)}h</td>
                    <td>{Math.round(row.breakMinutes)}</td>
                    <td>{Math.round(row.overtimeMinutes)}</td>
                    <td>{row.lateCount}</td>
                    <td>{row.entries}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {(report.data?.byEmployee.length ?? 0) > 0 && (
        <div className="ci-card" style={{ padding: 0 }}>
          <div style={{ padding: '18px 20px 0', fontWeight: 700, fontSize: 16 }}>Hours by employee</div>
          <div className="ci-table-wrap">
            <table className="ci-table">
              <thead>
                <tr><th>Employee</th><th>Work hours</th><th>Breaks (min)</th><th>Overtime (min)</th><th>Late arrivals</th><th>Entries</th></tr>
              </thead>
              <tbody>
                {(report.data?.byEmployee ?? []).map((person) => (
                  <tr key={person.userId}>
                    <td style={{ fontWeight: 600 }}>{person.name}</td>
                    <td>{(person.workMinutes / 60).toFixed(2)}h</td>
                    <td>{Math.round(person.breakMinutes)}</td>
                    <td>{Math.round(person.overtimeMinutes)}</td>
                    <td>{person.lateCount}</td>
                    <td>{person.entries}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
