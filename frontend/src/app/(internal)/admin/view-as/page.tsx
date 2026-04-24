'use client';

import { useState } from 'react';
import { Eye, AlertTriangle } from 'lucide-react';
import { PageHeader } from '@/components/layout';
import { Card, Button, Badge, Input, Modal } from '@/components/ui';
import { useApi, useMutation } from '@/lib/hooks/use-api';

interface ActiveSession {
  id: string;
  admin_user_id: string; admin_name: string;
  impersonated_user_id: string; target_name: string;
  reason: string; started_at: string; expires_at: string;
}

interface User { id: string; full_name: string; email: string; user_type: string }

export default function ViewAsPage() {
  const [showStart, setShowStart] = useState(false);
  const { data: sessions, refetch } = useApi<ActiveSession[]>('/admin/view-as');

  return (
    <div>
      <PageHeader
        title="View As"
        description="Impersonate any user for support / diagnosis. Every action is audited."
        action={<Button onClick={() => setShowStart(true)}><Eye className="w-4 h-4" /> Start Session</Button>}
      />

      <Card className="mb-4">
        <div className="flex items-start gap-3 p-4">
          <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
          <div className="text-sm text-gray-300">
            View As is read-preferred but write-capable. Anything you do during a session is logged
            with <code className="text-xs">actor_type=admin_viewas</code> and references both your identity
            and the target user. Use deliberately.
          </div>
        </div>
      </Card>

      <Card padding={false}>
        <div className="px-4 py-2 border-b border-[var(--border-subtle)]">
          <h3 className="text-sm font-semibold">Active sessions</h3>
        </div>
        <div className="divide-y divide-[var(--border-subtle)]">
          {(!sessions || sessions.length === 0) ? (
            <div className="p-6 text-center text-sm text-gray-500">No active sessions</div>
          ) : sessions.map((s) => (
            <div key={s.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <div className="text-sm">
                  <strong>{s.admin_name}</strong> viewing as <strong>{s.target_name}</strong>
                </div>
                <div className="text-xs text-gray-500 mt-1">
                  Reason: {s.reason}
                </div>
                <div className="text-xs text-gray-500">
                  Expires {new Date(s.expires_at).toLocaleString()}
                </div>
              </div>
              <EndSessionButton id={s.id} onEnded={refetch} />
            </div>
          ))}
        </div>
      </Card>

      <StartViewAsModal open={showStart} onClose={() => setShowStart(false)} onStarted={() => { setShowStart(false); refetch(); }} />
    </div>
  );
}

function EndSessionButton({ id, onEnded }: { id: string; onEnded: () => void }) {
  const { mutate, loading } = useMutation('delete', `/admin/view-as/${id}`);
  return (
    <Button variant="secondary" loading={loading}
      onClick={async () => { await mutate(); onEnded(); }}>End</Button>
  );
}

function StartViewAsModal({ open, onClose, onStarted }: { open: boolean; onClose: () => void; onStarted: () => void }) {
  const [form, setForm] = useState({ target_user_id: '', reason: '', duration_minutes: 60 });
  const { mutate, loading, error } = useMutation<typeof form, { access_token: string }>('post', '/admin/view-as');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await mutate(form);
    if (r) onStarted();
  };

  return (
    <Modal open={open} onClose={onClose} title="Start View As Session"
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button loading={loading} onClick={() => (document.getElementById('view-as-form') as HTMLFormElement)?.requestSubmit()}>Start</Button>
      </>}
    >
      <form id="view-as-form" onSubmit={submit} className="space-y-3">
        {error && <div className="p-3 rounded bg-error-muted border border-error/30 text-error text-sm">{error}</div>}
        <Input label="Target user ID" required value={form.target_user_id}
          onChange={(e) => setForm({ ...form, target_user_id: e.target.value })}
          placeholder="UUID of the user to impersonate" />
        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-gray-300">Reason (required)</label>
          <textarea className="input-base w-full h-20 resize-none" required value={form.reason}
            onChange={(e) => setForm({ ...form, reason: e.target.value })}
            placeholder="Reproducing customer-reported invoice visibility issue (Ticket #1234)" />
        </div>
        <Input label="Duration (minutes)" type="number" min={5} max={240} value={form.duration_minutes}
          onChange={(e) => setForm({ ...form, duration_minutes: parseInt(e.target.value || '60') })} />
      </form>
    </Modal>
  );
}
