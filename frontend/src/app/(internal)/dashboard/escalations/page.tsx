'use client';

import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { PageHeader } from '@/components/layout';
import { Card, Button, Badge, Modal } from '@/components/ui';
import { useApi, useMutation } from '@/lib/hooks/use-api';

interface Escalation {
  id: string;
  reason_code: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  summary: string;
  status: 'open' | 'acknowledged' | 'resolved' | 'dismissed';
  project_id: string | null; project_name: string | null;
  raised_to_user_id: string | null; raised_to_name: string | null;
  created_at: string;
  resolution_notes: string | null;
}

const SEV_VARIANT: Record<string, 'default' | 'warning' | 'error' | 'info'> = {
  critical: 'error', high: 'warning', medium: 'info', low: 'default',
};

export default function EscalationsPage() {
  const [resolving, setResolving] = useState<Escalation | null>(null);
  const { data, refetch } = useApi<Escalation[]>('/escalations', { status: 'open' });
  const open = data ?? [];

  return (
    <div>
      <PageHeader
        title="Escalations"
        description="Escalated items (24h no-shows, SLA breaches, partner-flagged capacity). Resolve or dismiss."
      />

      {open.length === 0 ? (
        <Card className="py-14 text-center">
          <AlertTriangle className="w-10 h-10 mx-auto mb-2 text-gray-600" />
          <div className="text-gray-400">No open escalations</div>
        </Card>
      ) : (
        <Card padding={false}>
          <div className="divide-y divide-[var(--border-subtle)]">
            {open.map((e) => (
              <div key={e.id} className="p-4 flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 mt-0.5 text-amber-400" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant={SEV_VARIANT[e.severity] ?? 'default'}>{e.severity}</Badge>
                    <span className="font-mono text-xs text-gray-500">{e.reason_code}</span>
                    {e.project_name && <span className="text-xs text-gray-400">· {e.project_name}</span>}
                    {e.raised_to_name && <span className="text-xs text-gray-500">· raised to {e.raised_to_name}</span>}
                  </div>
                  <div className="text-sm mt-1">{e.summary}</div>
                  <div className="text-[11px] text-gray-500 mt-1">
                    Raised {new Date(e.created_at).toLocaleString()}
                  </div>
                </div>
                <Button variant="secondary" onClick={() => setResolving(e)}>Resolve</Button>
              </div>
            ))}
          </div>
        </Card>
      )}

      <ResolveModal escalation={resolving} onClose={() => setResolving(null)} onDone={() => { setResolving(null); refetch(); }} />
    </div>
  );
}

function ResolveModal({ escalation, onClose, onDone }: {
  escalation: Escalation | null; onClose: () => void; onDone: () => void;
}) {
  const [notes, setNotes] = useState('');
  const { mutate, loading, error } = useMutation(
    'patch', escalation ? `/escalations/${escalation.id}/resolve` : '/escalations/x/resolve',
  );
  if (!escalation) return null;

  return (
    <Modal open={!!escalation} onClose={onClose} title="Resolve escalation"
      description={escalation.summary}
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button loading={loading} onClick={async () => {
          const r = await mutate({ resolution_notes: notes, status: 'resolved' });
          if (r) onDone();
        }}>Resolve</Button>
      </>}
    >
      {error && <div className="p-3 rounded bg-error-muted border border-error/30 text-error text-sm mb-3">{error}</div>}
      <div className="space-y-1.5">
        <label className="block text-sm font-medium text-gray-300">Resolution notes</label>
        <textarea className="input-base w-full h-24 resize-none" required
          value={notes} onChange={(e) => setNotes(e.target.value)}
          placeholder="What action was taken? Who took it?" />
      </div>
    </Modal>
  );
}
