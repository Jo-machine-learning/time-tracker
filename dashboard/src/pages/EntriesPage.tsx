import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Clock, Edit3 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import toast from 'react-hot-toast';
import { EmptyState, ErrorBanner, Modal, StatusBadge } from '../components/ui';
import { apiFetch, formatApiError } from '../lib/api';

interface TimeEntry {
  id: string;
  user_id: string;
  clock_in: string;
  clock_out: string | null;
  status: 'pending' | 'approved' | 'corrected';
  is_late: boolean;
  late_minutes: number;
  correction_note?: string | null;
  employee?: { id: string; name: string; email?: string };
}

export function EntriesPage() {
  const qc = useQueryClient();
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [correctTarget, setCorrectTarget] = useState<TimeEntry | null>(null);

  const entries = useQuery({
    queryKey: ['time-entries', status, page],
    queryFn: () => {
      const params = new URLSearchParams({ page: String(page), pageSize: '15' });
      if (status) params.set('status', status);
      return apiFetch<{ data: TimeEntry[]; total: number; pageSize: number }>(`/time-entries?${params.toString()}`);
    },
  });

  const approveMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/time-entries/${id}/approve`, { method: 'PATCH' }),
    onSuccess: () => {
      toast.success('Time entry approved');
      void qc.invalidateQueries({ queryKey: ['time-entries'] });
    },
    onError: (err) => toast.error(formatApiError(err)),
  });

  const totalPages = Math.max(1, Math.ceil((entries.data?.total ?? 0) / 15));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by status"
          className="ci-select"
          style={{ width: 180 }}
        >
          <option value="">All statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="corrected">Corrected</option>
        </select>
      </div>

      {entries.isError && <ErrorBanner message={formatApiError(entries.error)} onRetry={() => void entries.refetch()} />}

      <div className="ci-card" style={{ padding: 0 }}>
        {entries.isLoading ? (
          <div style={{ padding: 24, color: 'var(--text-muted)' }}>Loading time entries…</div>
        ) : (entries.data?.data.length ?? 0) === 0 ? (
          <EmptyState icon={<Clock size={24} />} title="No time entries found" description="Try changing the status filter." />
        ) : (
          <div className="ci-table-wrap">
            <table className="ci-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Clock in</th>
                  <th>Clock out</th>
                  <th>Punctuality</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {(entries.data?.data ?? []).map((entry) => (
                  <tr key={entry.id}>
                    <td style={{ fontWeight: 600 }}>{entry.employee?.name ?? '—'}</td>
                    <td>{new Date(entry.clock_in).toLocaleString()}</td>
                    <td>{entry.clock_out ? new Date(entry.clock_out).toLocaleString() : 'Active'}</td>
                    <td>
                      {entry.is_late ? (
                        <span className="ci-badge ci-badge-warning">Late {entry.late_minutes}m</span>
                      ) : (
                        <span className="ci-badge ci-badge-neutral">On time</span>
                      )}
                    </td>
                    <td>
                      <StatusBadge status={entry.status} />
                    </td>
                    <td>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                        {entry.clock_out && entry.status !== 'approved' && (
                          <button
                            type="button"
                            disabled={approveMutation.isPending}
                            onClick={() => approveMutation.mutate(entry.id)}
                            className="ci-btn ci-btn-primary ci-btn-sm"
                          >
                            <Check size={14} /> Approve
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setCorrectTarget(entry)}
                          className="ci-btn ci-btn-secondary ci-btn-sm"
                        >
                          <Edit3 size={14} /> Correct
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="ci-btn ci-btn-secondary ci-btn-sm">
            Previous
          </button>
          <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="ci-btn ci-btn-secondary ci-btn-sm">
            Next
          </button>
        </div>
      )}

      {correctTarget && (
        <CorrectEntryModal
          entry={correctTarget}
          onClose={() => setCorrectTarget(null)}
          onSaved={() => {
            setCorrectTarget(null);
            void qc.invalidateQueries({ queryKey: ['time-entries'] });
          }}
        />
      )}
    </div>
  );
}

function toLocalInput(iso: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function CorrectEntryModal({ entry, onClose, onSaved }: { entry: TimeEntry; onClose: () => void; onSaved: () => void }) {
  const [clockIn, setClockIn] = useState(toLocalInput(entry.clock_in));
  const [clockOut, setClockOut] = useState(toLocalInput(entry.clock_out));
  const [note, setNote] = useState(entry.correction_note ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await apiFetch(`/time-entries/${entry.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          clock_in: clockIn ? new Date(clockIn).toISOString() : undefined,
          clock_out: clockOut ? new Date(clockOut).toISOString() : undefined,
          note: note.trim(),
        }),
      });
      toast.success('Time entry corrected');
      onSaved();
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={true} onClose={onClose} title={`Correct entry for ${entry.employee?.name ?? 'employee'}`}>
      <form onSubmit={(e) => void handleSubmit(e)} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {error && <ErrorBanner message={error} />}
        <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 13, fontWeight: 600 }}>
          Clock in
          <input type="datetime-local" required value={clockIn} onChange={(e) => setClockIn(e.target.value)} className="ci-input" />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 13, fontWeight: 600 }}>
          Clock out
          <input type="datetime-local" value={clockOut} onChange={(e) => setClockOut(e.target.value)} className="ci-input" />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 13, fontWeight: 600 }}>
          Correction note (required, min 3 chars)
          <input required minLength={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Reason for adjustment" className="ci-input" />
        </label>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button type="button" onClick={onClose} disabled={busy} className="ci-btn ci-btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={busy} className="ci-btn ci-btn-primary">
            {busy ? 'Saving…' : 'Save correction'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
