import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, Plus, XCircle } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import toast from 'react-hot-toast';
import { ConfirmDialog, EmptyState, ErrorBanner, Modal, StatusBadge } from '../components/ui';
import { apiFetch, formatApiError } from '../lib/api';
import type { EmployeeProfile } from './EmployeesPage';

interface Shift {
  id: string;
  user_id: string;
  planned_start: string;
  planned_end: string;
  location: string;
  status: 'planned' | 'cancelled';
  employee?: { id: string; name: string };
}

export function ShiftsPage() {
  const qc = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<Shift | null>(null);

  const shifts = useQuery({
    queryKey: ['shifts'],
    queryFn: () => apiFetch<Shift[]>('/shifts'),
  });

  const profiles = useQuery({
    queryKey: ['profiles'],
    queryFn: () => apiFetch<EmployeeProfile[]>('/profiles'),
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/shifts/${id}`, { method: 'PATCH', body: JSON.stringify({ status: 'cancelled' }) }),
    onSuccess: () => {
      toast.success('Shift cancelled');
      setCancelTarget(null);
      void qc.invalidateQueries({ queryKey: ['shifts'] });
    },
    onError: (err) => toast.error(formatApiError(err)),
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)' }}>
          Shifts are capped at 16 hours maximum and cannot overlap for the same employee.
        </p>
        <button type="button" onClick={() => setCreateOpen(true)} className="ci-btn ci-btn-primary">
          <Plus size={16} /> Schedule shift
        </button>
      </div>

      {shifts.isError && <ErrorBanner message={formatApiError(shifts.error)} onRetry={() => void shifts.refetch()} />}

      <div className="ci-card" style={{ padding: 0 }}>
        {shifts.isLoading ? (
          <div style={{ padding: 24, color: 'var(--text-muted)' }}>Loading shifts…</div>
        ) : (shifts.data?.length ?? 0) === 0 ? (
          <EmptyState icon={<CalendarClock size={24} />} title="No shifts scheduled" description="Create a shift to assign work hours." />
        ) : (
          <div className="ci-table-wrap">
            <table className="ci-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Start</th>
                  <th>End</th>
                  <th>Location</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {(shifts.data ?? []).map((s) => (
                  <tr key={s.id}>
                    <td style={{ fontWeight: 600 }}>{s.employee?.name ?? '—'}</td>
                    <td>{new Date(s.planned_start).toLocaleString()}</td>
                    <td>{new Date(s.planned_end).toLocaleString()}</td>
                    <td>{s.location}</td>
                    <td>
                      <StatusBadge status={s.status} />
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      {s.status === 'planned' && (
                        <button
                          type="button"
                          onClick={() => setCancelTarget(s)}
                          className="ci-btn ci-btn-danger ci-btn-sm"
                        >
                          <XCircle size={14} /> Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <CreateShiftModal
        open={createOpen}
        employees={(profiles.data ?? []).filter((p) => p.is_active)}
        onClose={() => setCreateOpen(false)}
        onCreated={() => {
          setCreateOpen(false);
          void qc.invalidateQueries({ queryKey: ['shifts'] });
        }}
      />

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={() => cancelTarget && cancelMutation.mutate(cancelTarget.id)}
        title="Cancel shift?"
        message={`Cancel the shift for ${cancelTarget?.employee?.name ?? 'this employee'} at ${cancelTarget?.location ?? ''}?`}
        confirmLabel="Cancel shift"
        danger={true}
        busy={cancelMutation.isPending}
      />
    </div>
  );
}

function CreateShiftModal({
  open,
  employees,
  onClose,
  onCreated,
}: {
  open: boolean;
  employees: EmployeeProfile[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const [userId, setUserId] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [location, setLocation] = useState('Main Office');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const startDate = new Date(start);
      const endDate = new Date(end);
      const diffHours = (endDate.getTime() - startDate.getTime()) / 3_600_000;
      if (diffHours <= 0) throw new Error('Shift end time must be after start time.');
      if (diffHours > 16) throw new Error('Shifts cannot exceed 16 hours.');

      await apiFetch('/shifts', {
        method: 'POST',
        body: JSON.stringify({
          user_id: userId || employees[0]?.id,
          planned_start: startDate.toISOString(),
          planned_end: endDate.toISOString(),
          location: location.trim(),
        }),
      });
      toast.success('Shift scheduled');
      onCreated();
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Schedule shift" description="Maximum shift duration is 16 hours.">
      <form onSubmit={(e) => void handleSubmit(e)} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {error && <ErrorBanner message={error} />}
        <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 13, fontWeight: 600 }}>
          Employee
          <select required value={userId || employees[0]?.id || ''} onChange={(e) => setUserId(e.target.value)} className="ci-select">
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.name}
              </option>
            ))}
          </select>
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 13, fontWeight: 600 }}>
          Planned start
          <input type="datetime-local" required value={start} onChange={(e) => setStart(e.target.value)} className="ci-input" />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 13, fontWeight: 600 }}>
          Planned end (max 16h after start)
          <input type="datetime-local" required value={end} onChange={(e) => setEnd(e.target.value)} className="ci-input" />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 13, fontWeight: 600 }}>
          Location
          <input required value={location} onChange={(e) => setLocation(e.target.value)} className="ci-input" />
        </label>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button type="button" onClick={onClose} disabled={busy} className="ci-btn ci-btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={busy} className="ci-btn ci-btn-primary">
            {busy ? 'Scheduling…' : 'Create shift'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
