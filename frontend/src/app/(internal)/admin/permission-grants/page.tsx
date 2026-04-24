'use client';

import { useState } from 'react';
import { Plus, KeyRound } from 'lucide-react';
import { PageHeader } from '@/components/layout';
import { Card, Button, Badge, Input, Select, Modal } from '@/components/ui';
import { useApi, useMutation } from '@/lib/hooks/use-api';

interface Grant {
  id: string;
  grantee_user_id: string;
  granted_by: string;
  scope_type: 'project' | 'work_order' | 'tenant';
  scope_id: string | null;
  permission_keys: string[];
  reason: string;
  status: 'active' | 'revoked' | 'expired';
  granted_at: string;
  expires_at: string;
}

export default function PermissionGrantsPage() {
  const [showCreate, setShowCreate] = useState(false);
  const { data: grants, refetch } = useApi<Grant[]>('/admin/permission-grants');

  return (
    <div>
      <PageHeader
        title="OOO Permission Grants"
        description="Temporary access for coverage scenarios. Auto-revoked at expiry."
        action={<Button onClick={() => setShowCreate(true)}><Plus className="w-4 h-4" /> New Grant</Button>}
      />

      <Card padding={false}>
        <div className="divide-y divide-[var(--border-subtle)]">
          {(!grants || grants.length === 0) ? (
            <div className="p-6 text-center text-sm text-gray-500">No grants yet</div>
          ) : grants.map((g) => (
            <div key={g.id} className="p-4 flex items-start gap-4">
              <KeyRound className="w-4 h-4 mt-1 text-amber-400" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant={g.status === 'active' ? 'success' : g.status === 'expired' ? 'warning' : 'default'}>{g.status}</Badge>
                  <span className="text-xs text-gray-400">{g.scope_type}{g.scope_id ? `:${g.scope_id.slice(0, 8)}` : ''}</span>
                  <span className="text-xs text-gray-500">expires {new Date(g.expires_at).toLocaleString()}</span>
                </div>
                <div className="text-sm mt-1 font-mono text-xs">{g.permission_keys.join(', ')}</div>
                <div className="text-xs text-gray-400 mt-1">Reason: {g.reason}</div>
              </div>
              {g.status === 'active' && (
                <RevokeButton id={g.id} onRevoked={refetch} />
              )}
            </div>
          ))}
        </div>
      </Card>

      <CreateGrantModal open={showCreate} onClose={() => setShowCreate(false)} onCreated={() => { setShowCreate(false); refetch(); }} />
    </div>
  );
}

function RevokeButton({ id, onRevoked }: { id: string; onRevoked: () => void }) {
  const { mutate, loading } = useMutation('delete', `/admin/permission-grants/${id}`);
  return <Button variant="secondary" loading={loading}
    onClick={async () => { await mutate({ reason: 'Manual revocation from admin UI' }); onRevoked(); }}>Revoke</Button>;
}

function CreateGrantModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 16);
  const [form, setForm] = useState({
    grantee_user_id: '', scope_type: 'project', scope_id: '',
    permission_keys: 'approve_billing', reason: '', expires_at: tomorrow,
  });
  const { mutate, loading, error } = useMutation('post', '/admin/permission-grants');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await mutate({
      ...form,
      permission_keys: form.permission_keys.split(',').map((s) => s.trim()).filter(Boolean),
      expires_at: new Date(form.expires_at).toISOString(),
      scope_id: form.scope_id || undefined,
    });
    if (r) onCreated();
  };

  return (
    <Modal open={open} onClose={onClose} title="Create Permission Grant"
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button loading={loading} onClick={() => (document.getElementById('grant-form') as HTMLFormElement)?.requestSubmit()}>Grant</Button>
      </>}
    >
      <form id="grant-form" onSubmit={submit} className="space-y-3">
        {error && <div className="p-3 rounded bg-error-muted border border-error/30 text-error text-sm">{error}</div>}
        <Input label="Grantee user ID (UUID)" required value={form.grantee_user_id}
          onChange={(e) => setForm({ ...form, grantee_user_id: e.target.value })} />
        <div className="grid grid-cols-2 gap-3">
          <Select label="Scope" value={form.scope_type}
            onChange={(e) => setForm({ ...form, scope_type: e.target.value })}
            options={[
              { value: 'project', label: 'Project' },
              { value: 'work_order', label: 'Work Order' },
              { value: 'tenant', label: 'Tenant-wide' },
            ]} />
          <Input label="Scope ID" value={form.scope_id}
            onChange={(e) => setForm({ ...form, scope_id: e.target.value })}
            placeholder="leave blank for tenant-wide" />
        </div>
        <Input label="Permissions (comma-separated)" required value={form.permission_keys}
          onChange={(e) => setForm({ ...form, permission_keys: e.target.value })} />
        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-gray-300">Reason (required)</label>
          <textarea required className="input-base w-full h-20 resize-none" value={form.reason}
            onChange={(e) => setForm({ ...form, reason: e.target.value })}
            placeholder="Jane is OOO — approve Acme invoice on her behalf. Approved by M. Singh on Slack thread #ops." />
        </div>
        <Input label="Expires at" type="datetime-local" required value={form.expires_at}
          onChange={(e) => setForm({ ...form, expires_at: e.target.value })} />
      </form>
    </Modal>
  );
}
