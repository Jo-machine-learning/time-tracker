import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import type { ReactNode } from 'react';

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="ci-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="ci-modal-title">
      <div className="ci-modal">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 16 }}>
          <div>
            <h2 id="ci-modal-title" style={{ fontSize: 18, fontWeight: 700 }}>{title}</h2>
            {description && <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="ci-btn ci-btn-secondary ci-btn-sm"
          >
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  danger = false,
  busy = false,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  busy?: boolean;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <p style={{ margin: '0 0 20px', fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{message}</p>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
        <button type="button" onClick={onClose} disabled={busy} className="ci-btn ci-btn-secondary">
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={busy}
          className={`ci-btn ${danger ? 'ci-btn-danger' : 'ci-btn-primary'}`}
        >
          {busy ? 'Working…' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div
      role="alert"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        padding: '12px 16px',
        borderRadius: 10,
        background: 'var(--danger-soft)',
        color: 'var(--danger)',
        border: '1px solid rgba(220, 38, 38, 0.25)',
        fontSize: 14,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <AlertTriangle size={18} />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button type="button" onClick={onRetry} className="ci-btn ci-btn-secondary ci-btn-sm">
          Retry
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-muted)' }}>
      <div style={{ display: 'inline-flex', padding: 12, borderRadius: 12, background: 'var(--bg-surface-alt)', marginBottom: 12 }}>
        {icon ?? <Info size={24} />}
      </div>
      <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 6 }}>{title}</h3>
      <p style={{ fontSize: 14, maxWidth: 420, margin: '0 auto 16px' }}>{description}</p>
      {action}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const s = status.toLowerCase();
  if (s === 'approved' || s === 'active') {
    return (
      <span className="ci-badge ci-badge-success">
        <CheckCircle2 size={12} /> {status}
      </span>
    );
  }
  if (s === 'corrected' || s === 'manager') {
    return <span className="ci-badge ci-badge-accent">{status}</span>;
  }
  if (s === 'pending' || s === 'planned') {
    return <span className="ci-badge ci-badge-warning">{status}</span>;
  }
  if (s === 'inactive' || s === 'cancelled') {
    return <span className="ci-badge ci-badge-danger">{status}</span>;
  }
  return <span className="ci-badge ci-badge-neutral">{status}</span>;
}

export function LoadingCards({ count = 4 }: { count?: number }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 16 }}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="ci-card" style={{ height: 104, opacity: 0.6 }} />
      ))}
    </div>
  );
}
