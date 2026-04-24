'use client';

import { useState } from 'react';
import { GitMerge } from 'lucide-react';
import { PageHeader } from '@/components/layout';
import { Card, Button, Badge, Input, Modal } from '@/components/ui';
import { useApi, useMutation } from '@/lib/hooks/use-api';

interface Amendment {
  id: string;
  project_id: string; project_name: string;
  initiated_by_name: string;
  reason: string;
  delta_devices: number; delta_vehicles: number; delta_cost_cents: number;
  status: 'draft' | 'submitted' | 'approved' | 'rejected' | 'applied';
  created_at: string;
}

export default function ScopeAmendmentsPage() {
  const [creating, setCreating] = useState(false);
  const { data, refetch } = useApi<Amendment[]>('/scope-amendments');
  const amendments = data ?? [];

  return (
    <div>
      <PageHeader
        title="Scope Amendments"
        description="Mid-project change orders. Submitted amendments re-trigger Coupa when approved."
        action={<Button onClick={() => setCreating(true)}>New Amendment</Button>}
      />

      <Card padding={false}>
        <div className="divide-y divide-[var(--border-subtle)]">
          {amendments.length === 0 ? (
            <div className="p-10 text-center">
              <GitMerge className="w-10 h-10 mx-auto mb-2 text-gray-600" />
              <div className="text-sm text-gray-500">No amendments</div>
            </div>
          ) : amendments.map((a) => (
            <div key={a.id} className="p-4">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant={
                  a.status === 'approved' || a.status === 'applied' ? 'success' :
                  a.status === 'rejected' ? 'error' :
                  a.status === 'submitted' ? 'warning' : 'default'
                }>{a.status}</Badge>
                <span className="text-xs text-gray-400">{a.project_name}</span>
                <span className="text-xs text-gray-500">by {a.initiated_by_name}</span>
              </div>
              <div className="text-sm mt-1">{a.reason}</div>
              <div className="text-xs text-gray-500 mt-1">
                Δ devices {a.delta_devices} · Δ vehicles {a.delta_vehicles} · Δ cost ${(a.delta_cost_cents / 100).toFixed(2)}
              </div>
              {a.status === 'submitted' && (
                <div className="mt-2 flex gap-2">
                  <DecideButton id={a.id} decision="approve" onDone={refetch} />
                  <DecideButton id={a.id} decision="reject" onDone={refetch} />
                </div>
              )}
              {a.status === 'approved' && (
                <ApplyButton id={a.id} onDone={refetch} />
              )}
            </div>
          ))}
        </div>
      </Card>

      <CreateModal open={creating} onClose={() => setCreating(false)} onDone={() => { setCreating(false); refetch(); }} />
    </div>
  );
}

function DecideButton({ id, decision, onDone }: { id: string; decision: 'approve' | 'reject'; onDone: () => void }) {
  const [notes, setNotes] = useState('');
  const { mutate, loading } = useMutation('patch', `/scope-amendments/${id}/decide`);
  return (
    <Button variant={decision === 'approve' ? 'primary' : 'secondary'} loading={loading}
      onClick={async () => { await mutate({ decision, notes }); onDone(); }}>
      {decision === 'approve' ? 'Approve' : 'Reject'}
    </Button>
  );
}

function ApplyButton({ id, onDone }: { id: string; onDone: () => void }) {
  const { mutate, loading } = useMutation('patch', `/scope-amendments/${id}/apply`);
  return (
    <Button className="mt-2" loading={loading}
      onClick={async () => { await mutate(); onDone(); }}>Apply</Button>
  );
}

function CreateModal({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const [form, setForm] = useState({
    project_id: '', work_order_id: '', reason: '',
    delta_devices: 0, delta_vehicles: 0, delta_cost_cents: 0,
  });
  const { mutate, loading, error } = useMutation('post', '/scope-amendments');
  return (
    <Modal open={open} onClose={onClose} title="Submit Scope Amendment"
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button loading={loading} onClick={async () => {
          const r = await mutate({
            ...form,
            work_order_id: form.work_order_id || undefined,
          });
          if (r) onDone();
        }}>Submit</Button>
      </>}
    >
      {error && <div className="p-3 rounded bg-error-muted border border-error/30 text-error text-sm mb-2">{error}</div>}
      <div className="space-y-3">
        <Input label="Project ID (UUID)" required value={form.project_id}
          onChange={(e) => setForm({ ...form, project_id: e.target.value })} />
        <Input label="Work Order ID (optional)" value={form.work_order_id}
          onChange={(e) => setForm({ ...form, work_order_id: e.target.value })} />
        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-gray-300">Reason</label>
          <textarea required className="input-base w-full h-20 resize-none" value={form.reason}
            onChange={(e) => setForm({ ...form, reason: e.target.value })}
            placeholder="Install count exceeded ordered — need 12 extra GPS trackers." />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <Input label="Δ devices" type="number" value={form.delta_devices}
            onChange={(e) => setForm({ ...form, delta_devices: parseInt(e.target.value || '0') })} />
          <Input label="Δ vehicles" type="number" value={form.delta_vehicles}
            onChange={(e) => setForm({ ...form, delta_vehicles: parseInt(e.target.value || '0') })} />
          <Input label="Δ cost (cents)" type="number" value={form.delta_cost_cents}
            onChange={(e) => setForm({ ...form, delta_cost_cents: parseInt(e.target.value || '0') })} />
        </div>
      </div>
    </Modal>
  );
}
