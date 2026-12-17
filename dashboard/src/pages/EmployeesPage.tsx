import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit2, KeyRound, Plus, Search, Trash2, UserCheck, UserMinus, Users } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import toast from 'react-hot-toast';
import { ConfirmDialog, EmptyState, ErrorBanner, Modal, StatusBadge } from '../components/ui';
import { apiFetch, formatApiError } from '../lib/api';

export interface EmployeeProfile {
  id: string;
  name: string;
  email: string;
  role: 'employee' | 'manager' | 'admin';
  weekly_target_hours: number;
  is_active: boolean;
  created_at?: string;
}

const PAGE_SIZE = 10;

export function EmployeesPage({ currentUserId }: { currentUserId?: string }) {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'employee' | 'manager' | 'admin'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [page, setPage] = useState(1);

  const [addOpen, setAddOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<EmployeeProfile | null>(null);
  const [resetTarget, setResetTarget] = useState<EmployeeProfile | null>(null);
  const [toggleTarget, setToggleTarget] = useState<EmployeeProfile | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ emp: EmployeeProfile; force: boolean } | null>(null);

  const profiles = useQuery({
    queryKey: ['profiles'],
    queryFn: () => apiFetch<EmployeeProfile[]>('/profiles'),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (profiles.data ?? []).filter((p) => {
      if (q && !p.name.toLowerCase().includes(q) && !p.email.toLowerCase().includes(q)) return false;
      if (roleFilter !== 'all' && p.role !== roleFilter) return false;
      if (statusFilter === 'active' && !p.is_active) return false;
      if (statusFilter === 'inactive' && p.is_active) return false;
      return true;
    });
  }, [profiles.data, search, roleFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const toggleMutation = useMutation({
    mutationFn: (emp: EmployeeProfile) =>
      apiFetch<EmployeeProfile>(`/profiles/${emp.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: !emp.is_active }),
      }),
    onSuccess: (updated) => {
      toast.success(`${updated.name} is now ${updated.is_active ? 'active' : 'inactive'}`);
      setToggleTarget(null);
      void qc.invalidateQueries({ queryKey: ['profiles'] });
    },
    onError: (err) => toast.error(formatApiError(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: ({ id, force }: { id: string; force: boolean }) =>
      apiFetch<{ message: string }>(`/profiles/${id}${force ? '?force=true' : ''}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('Employee account deleted');
      setDeleteTarget(null);
      void qc.invalidateQueries({ queryKey: ['profiles'] });
    },
    onError: (err) => {
      const msg = formatApiError(err);
      if (msg.includes('attendance or shift history') && deleteTarget && !deleteTarget.force) {
        setDeleteTarget({ emp: deleteTarget.emp, force: true });
      } else {
        toast.error(msg);
      }
    },
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, flex: 1, minWidth: 260 }}>
          <div style={{ position: 'relative', flex: '1 1 220px', maxWidth: 320 }}>
            <Search size={16} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name or email…"
              aria-label="Search employees"
              className="ci-input"
              style={{ paddingLeft: 34 }}
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value as typeof roleFilter);
              setPage(1);
            }}
            aria-label="Filter by role"
            className="ci-select"
            style={{ width: 140 }}
          >
            <option value="all">All roles</option>
            <option value="employee">Employee</option>
            <option value="manager">Manager</option>
            <option value="admin">Admin</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as typeof statusFilter);
              setPage(1);
            }}
            aria-label="Filter by status"
            className="ci-select"
            style={{ width: 140 }}
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>

        <button type="button" onClick={() => setAddOpen(true)} className="ci-btn ci-btn-primary">
          <Plus size={16} />
          Add employee
        </button>
      </div>

      {profiles.isError && <ErrorBanner message={formatApiError(profiles.error)} onRetry={() => void profiles.refetch()} />}

      <div className="ci-card" style={{ padding: 0 }}>
        {profiles.isLoading ? (
          <div style={{ padding: 24, color: 'var(--text-muted)' }}>Loading employees…</div>
        ) : paged.length === 0 ? (
          <EmptyState
            icon={<Users size={24} />}
            title="No employees match your filters"
            description="Try clearing your search or filters, or add a new employee account."
          />
        ) : (
          <div className="ci-table-wrap">
            <table className="ci-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Weekly target</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {paged.map((emp) => {
                  const isSelf = emp.id === currentUserId;
                  return (
                    <tr key={emp.id}>
                      <td style={{ fontWeight: 600 }}>
                        {emp.name} {isSelf && <span className="ci-badge ci-badge-accent">You</span>}
                      </td>
                      <td style={{ color: 'var(--text-secondary)' }}>{emp.email}</td>
                      <td>
                        <StatusBadge status={emp.role} />
                      </td>
                      <td>{emp.weekly_target_hours}h / wk</td>
                      <td>
                        <StatusBadge status={emp.is_active ? 'active' : 'inactive'} />
                      </td>
                      <td>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                          <button
                            type="button"
                            onClick={() => setEditTarget(emp)}
                            title="Edit employee"
                            aria-label={`Edit ${emp.name}`}
                            className="ci-btn ci-btn-secondary ci-btn-sm"
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setResetTarget(emp)}
                            title="Reset password"
                            aria-label={`Reset password for ${emp.name}`}
                            className="ci-btn ci-btn-secondary ci-btn-sm"
                          >
                            <KeyRound size={14} />
                          </button>
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => setToggleTarget(emp)}
                            title={emp.is_active ? 'Deactivate account' : 'Reactivate account'}
                            aria-label={`${emp.is_active ? 'Deactivate' : 'Reactivate'} ${emp.name}`}
                            className="ci-btn ci-btn-secondary ci-btn-sm"
                          >
                            {emp.is_active ? <UserMinus size={14} /> : <UserCheck size={14} />}
                          </button>
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => setDeleteTarget({ emp, force: false })}
                            title="Delete employee"
                            aria-label={`Delete ${emp.name}`}
                            className="ci-btn ci-btn-danger ci-btn-sm"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13, color: 'var(--text-muted)' }}>
          <span>
            Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length}
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="ci-btn ci-btn-secondary ci-btn-sm">
              Previous
            </button>
            <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="ci-btn ci-btn-secondary ci-btn-sm">
              Next
            </button>
          </div>
        </div>
      )}

      <EmployeeFormModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onSaved={() => {
          setAddOpen(false);
          void qc.invalidateQueries({ queryKey: ['profiles'] });
        }}
      />

      {editTarget && (
        <EmployeeFormModal
          open={true}
          initial={editTarget}
          onClose={() => setEditTarget(null)}
          onSaved={() => {
            setEditTarget(null);
            void qc.invalidateQueries({ queryKey: ['profiles'] });
          }}
        />
      )}

      {resetTarget && <ResetPasswordModal employee={resetTarget} onClose={() => setResetTarget(null)} />}

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        onClose={() => setToggleTarget(null)}
        onConfirm={() => toggleTarget && toggleMutation.mutate(toggleTarget)}
        title={toggleTarget?.is_active ? 'Deactivate employee?' : 'Reactivate employee?'}
        message={
          toggleTarget?.is_active
            ? `${toggleTarget.name} will no longer be able to sign in or clock in, but all attendance history will be preserved.`
            : `${toggleTarget?.name} will regain access to Clock In.`
        }
        confirmLabel={toggleTarget?.is_active ? 'Deactivate' : 'Reactivate'}
        danger={Boolean(toggleTarget?.is_active)}
        busy={toggleMutation.isPending}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate({ id: deleteTarget.emp.id, force: deleteTarget.force })}
        title={deleteTarget?.force ? 'Permanently delete employee & history?' : 'Delete employee?'}
        message={
          deleteTarget?.force
            ? `${deleteTarget.emp.name} has existing time entries or shifts. Permanent deletion will erase their account AND all associated attendance history. Consider deactivating instead.`
            : `Are you sure you want to delete ${deleteTarget?.emp.name}? If they have attendance history, you will be prompted before permanent deletion.`
        }
        confirmLabel={deleteTarget?.force ? 'Permanently delete' : 'Delete'}
        danger={true}
        busy={deleteMutation.isPending}
      />
    </div>
  );
}

function EmployeeFormModal({
  open,
  initial,
  onClose,
  onSaved,
}: {
  open: boolean;
  initial?: EmployeeProfile;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = Boolean(initial);
  const [name, setName] = useState(initial?.name ?? '');
  const [email, setEmail] = useState(initial?.email ?? '');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<EmployeeProfile['role']>(initial?.role ?? 'employee');
  const [weeklyTarget, setWeeklyTarget] = useState(String(initial?.weekly_target_hours ?? 40));
  const [isActive, setIsActive] = useState(initial?.is_active ?? true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const hours = Number(weeklyTarget);
      if (Number.isNaN(hours) || hours < 0 || hours > 168) {
        throw new Error('Weekly target hours must be between 0 and 168.');
      }
      if (isEdit && initial) {
        await apiFetch(`/profiles/${initial.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ name: name.trim(), email: email.trim(), role, weekly_target_hours: hours, is_active: isActive }),
        });
        toast.success('Employee updated');
      } else {
        await apiFetch('/profiles', {
          method: 'POST',
          body: JSON.stringify({
            name: name.trim(),
            email: email.trim(),
            password,
            role,
            weekly_target_hours: hours,
            is_active: isActive,
          }),
        });
        toast.success('Employee created');
      }
      onSaved();
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? `Edit ${initial?.name}` : 'Add employee'}>
      <form onSubmit={(e) => void handleSubmit(e)} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {error && <ErrorBanner message={error} />}
        <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 13, fontWeight: 600 }}>
          Full name
          <input required minLength={2} value={name} onChange={(e) => setName(e.target.value)} className="ci-input" />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 13, fontWeight: 600 }}>
          Email address
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="ci-input" />
        </label>
        {!isEdit && (
          <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 13, fontWeight: 600 }}>
            Initial password (min 8 chars, letters + numbers)
            <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="ci-input" />
          </label>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 13, fontWeight: 600 }}>
            Role
            <select value={role} onChange={(e) => setRole(e.target.value as EmployeeProfile['role'])} className="ci-select">
              <option value="employee">Employee</option>
              <option value="manager">Manager</option>
              <option value="admin">Admin</option>
            </select>
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 13, fontWeight: 600 }}>
            Weekly target (hours)
            <input type="number" min={0} max={168} step="0.5" value={weeklyTarget} onChange={(e) => setWeeklyTarget(e.target.value)} className="ci-input" />
          </label>
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, cursor: 'pointer' }}>
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
          Account active (can sign in and clock in)
        </label>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
          <button type="button" onClick={onClose} disabled={busy} className="ci-btn ci-btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={busy} className="ci-btn ci-btn-primary">
            {busy ? 'Saving…' : isEdit ? 'Save changes' : 'Create employee'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ResetPasswordModal({ employee, onClose }: { employee: EmployeeProfile; onClose: () => void }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await apiFetch(`/profiles/${employee.id}/reset-password`, {
        method: 'POST',
        body: JSON.stringify({ password }),
      });
      toast.success(`Password updated for ${employee.name}`);
      onClose();
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={true} onClose={onClose} title={`Reset password for ${employee.name}`}>
      <form onSubmit={(e) => void handleSubmit(e)} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {error && <ErrorBanner message={error} />}
        <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 13, fontWeight: 600 }}>
          New password (min 8 chars, letters + numbers)
          <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="ci-input" />
        </label>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button type="button" onClick={onClose} disabled={busy} className="ci-btn ci-btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={busy} className="ci-btn ci-btn-primary">
            {busy ? 'Updating…' : 'Update password'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
