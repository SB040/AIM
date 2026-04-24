'use client';

import { useState } from 'react';
import { Plus, AlertTriangle, Clock, CheckCircle, XCircle, Wrench } from 'lucide-react';
import { PageHeader } from '@/components/layout';
import { Card, Button, Badge, Modal, Input, Select } from '@/components/ui';
import { usePaginatedApi, useMutation } from '@/lib/hooks/use-api';

interface ServiceRequest {
  id: string;
  subject: string;
  body: string;
  kind: 'support' | 'question' | 'complaint' | 'change_request' | 'other';
  priority: 'low' | 'normal' | 'high' | 'urgent';
  status: 'open' | 'in_progress' | 'waiting_customer' | 'resolved' | 'closed' | 'cancelled';
  created_at: string;
  resolved_at?: string;
  project_id?: string;
  project_name?: string;
}

const PRIORITY_VARIANT: Record<string, 'error' | 'warning' | 'info' | 'default'> = {
  urgent: 'error', high: 'warning', normal: 'info', low: 'default',
};

const STATUS_ICONS = {
  open: AlertTriangle,
  in_progress: Clock,
  waiting_customer: Clock,
  resolved: CheckCircle,
  closed: XCircle,
  cancelled: XCircle,
};

export default function ServiceRequestsPage() {
  const [showCreate, setShowCreate] = useState(false);
  const {
    data: requests, loading, refetch,
  } = usePaginatedApi<ServiceRequest>('/service-requests', { sort_by: 'created_at', sort_order: 'desc' });

  return (
    <div>
      <PageHeader
        title="Service Requests"
        description="Raise a support ticket — your project manager is notified automatically"
        action={
          <Button onClick={() => setShowCreate(true)}>
            <Plus className="w-4 h-4" /> New Request
          </Button>
        }
      />

      {loading ? (
        <Card className="animate-pulse"><div className="h-48" /></Card>
      ) : requests.length === 0 ? (
        <Card className="py-16 text-center">
          <Wrench className="w-10 h-10 text-gray-600 mx-auto mb-3" />
          <p className="text-gray-400">No service requests</p>
          <p className="text-sm text-gray-600 mt-1">Open one if anything needs attention from your project manager</p>
        </Card>
      ) : (
        <div className="space-y-2">
          {requests.map((req) => {
            const StatusIcon = STATUS_ICONS[req.status] ?? AlertTriangle;
            return (
              <Card key={req.id} padding={false} className="p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <StatusIcon className={`w-4 h-4 ${req.status === 'open' ? 'text-yellow-400' : req.status === 'resolved' ? 'text-emerald-400' : 'text-gray-400'}`} />
                      <span className="text-sm font-medium text-gray-200 truncate">{req.subject}</span>
                      <Badge variant={PRIORITY_VARIANT[req.priority] ?? 'default'}>{req.priority}</Badge>
                      <Badge variant={req.status === 'open' ? 'warning' : req.status === 'resolved' ? 'success' : 'default'}>{req.status}</Badge>
                    </div>
                    <p className="text-xs text-gray-400 mt-1 line-clamp-2">{req.body}</p>
                    {req.project_name && (
                      <p className="text-[11px] text-gray-500 mt-1">Project: {req.project_name}</p>
                    )}
                  </div>
                  <span className="text-xs text-gray-500 whitespace-nowrap">{new Date(req.created_at).toLocaleDateString()}</span>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <CreateServiceRequestModal open={showCreate} onClose={() => setShowCreate(false)} onCreated={() => { setShowCreate(false); refetch(); }} />
    </div>
  );
}

function CreateServiceRequestModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const [form, setForm] = useState({ subject: '', body: '', kind: 'support', priority: 'normal' });
  const { mutate, loading, error } = useMutation('post', '/service-requests');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = await mutate(form);
    if (result) {
      setForm({ subject: '', body: '', kind: 'support', priority: 'normal' });
      onCreated();
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Raise a Support Ticket"
      description="Your project manager will be notified automatically"
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button loading={loading} onClick={() => (document.getElementById('sr-form') as HTMLFormElement)?.requestSubmit()}>Submit</Button>
      </>}
    >
      <form id="sr-form" onSubmit={handleSubmit} className="space-y-4">
        {error && <div className="p-3 rounded-button bg-error-muted border border-error/30 text-error text-sm">{error}</div>}
        <Input label="Subject" required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
        <div className="grid grid-cols-2 gap-4">
          <Select label="Type" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })} options={[
            { value: 'support', label: 'Support' },
            { value: 'question', label: 'Question' },
            { value: 'complaint', label: 'Complaint' },
            { value: 'change_request', label: 'Change Request' },
            { value: 'other', label: 'Other' },
          ]} />
          <Select label="Priority" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} options={[
            { value: 'low', label: 'Low' },
            { value: 'normal', label: 'Normal' },
            { value: 'high', label: 'High' },
            { value: 'urgent', label: 'Urgent' },
          ]} />
        </div>
        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-gray-300">Description</label>
          <textarea className="input-base w-full h-24 resize-none" required value={form.body}
            onChange={(e) => setForm({ ...form, body: e.target.value })}
            placeholder="Describe the issue in detail…" />
        </div>
      </form>
    </Modal>
  );
}
