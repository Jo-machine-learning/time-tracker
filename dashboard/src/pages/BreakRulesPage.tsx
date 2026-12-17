import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Save, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { ErrorBanner } from '../components/ui';
import { apiFetch, formatApiError } from '../lib/api';

interface BreakRule {
  min_work_minutes: number;
  required_break_minutes: number;
}

export function BreakRulesPage() {
  const qc = useQueryClient();
  const [rules, setRules] = useState<BreakRule[]>([]);

  const query = useQuery({
    queryKey: ['break-rules'],
    queryFn: () => apiFetch<BreakRule[]>('/break-rules'),
  });

  useEffect(() => {
    if (query.data) {
      setRules(query.data.map((r) => ({ min_work_minutes: r.min_work_minutes, required_break_minutes: r.required_break_minutes })));
    }
  }, [query.data]);

  const saveMutation = useMutation({
    mutationFn: (nextRules: BreakRule[]) =>
      apiFetch('/break-rules', { method: 'PUT', body: JSON.stringify(nextRules) }),
    onSuccess: () => {
      toast.success('Break policies updated');
      void qc.invalidateQueries({ queryKey: ['break-rules'] });
    },
    onError: (err) => toast.error(formatApiError(err)),
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 640 }}>
      {query.isError && <ErrorBanner message={formatApiError(query.error)} onRetry={() => void query.refetch()} />}
      <div className="ci-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div>
          <h2 style={{ fontSize: 16, fontWeight: 700 }}>Active break policies</h2>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
            Define minimum required break minutes based on shift work duration.
          </p>
        </div>

        {rules.map((rule, idx) => (
          <div key={idx} style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
            <label style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, fontWeight: 600 }}>
              Min work (minutes)
              <input
                type="number"
                min={1}
                value={rule.min_work_minutes}
                onChange={(e) =>
                  setRules((prev) => prev.map((r, i) => (i === idx ? { ...r, min_work_minutes: Number(e.target.value) } : r)))
                }
                className="ci-input"
              />
            </label>
            <label style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, fontWeight: 600 }}>
              Required break (minutes)
              <input
                type="number"
                min={1}
                value={rule.required_break_minutes}
                onChange={(e) =>
                  setRules((prev) => prev.map((r, i) => (i === idx ? { ...r, required_break_minutes: Number(e.target.value) } : r)))
                }
                className="ci-input"
              />
            </label>
            <button
              type="button"
              onClick={() => setRules((prev) => prev.filter((_, i) => i !== idx))}
              aria-label="Remove rule"
              className="ci-btn ci-btn-danger ci-btn-sm"
            >
              <Trash2 size={14} />
            </button>
          </div>
        ))}

        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6 }}>
          <button
            type="button"
            onClick={() => setRules((prev) => [...prev, { min_work_minutes: 360, required_break_minutes: 30 }])}
            className="ci-btn ci-btn-secondary"
          >
            <Plus size={16} /> Add rule
          </button>
          <button
            type="button"
            disabled={saveMutation.isPending}
            onClick={() => saveMutation.mutate(rules)}
            className="ci-btn ci-btn-primary"
          >
            <Save size={16} /> {saveMutation.isPending ? 'Saving…' : 'Save policies'}
          </button>
        </div>
      </div>
    </div>
  );
}
