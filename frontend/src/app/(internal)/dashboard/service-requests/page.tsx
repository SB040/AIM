'use client';

import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { PageHeader } from '@/components/layout';
import { Card, Badge } from '@/components/ui';
import { usePaginatedApi } from '@/lib/hooks/use-api';

interface ServiceRequest {
  id: string;
  subject: string; body: string;
  priority: string; status: string; kind: string;
  created_at: string;
  raised_by_name: string;
  assigned_to_name: string | null;
  project_name: string | null;
}

const PRI: Record<string, 'default' | 'info' | 'warning' | 'error'> = {
  low: 'default', normal: 'info', high: 'warning', urgent: 'error',
};

export default function InternalServiceRequestsPage() {
  const { data, loading } = usePaginatedApi<ServiceRequest>('/service-requests');
  return (
    <div>
      <PageHeader title="Service Requests" description="Customer-raised tickets across all projects." />
      <Card padding={false}>
        {loading ? (
          <div className="p-6 text-sm text-gray-500">Loading…</div>
        ) : !data.length ? (
          <div className="p-10 text-center">
            <ShieldAlert className="w-10 h-10 mx-auto mb-2 text-gray-600" />
            <div className="text-sm text-gray-500">No service requests</div>
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {data.map((r) => (
              <div key={r.id} className="p-4">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant={PRI[r.priority] ?? 'default'}>{r.priority}</Badge>
                  <Badge variant={r.status === 'open' ? 'warning' : r.status === 'resolved' ? 'success' : 'default'}>{r.status}</Badge>
                  <span className="text-xs text-gray-500">{r.kind}</span>
                  {r.project_name && <span className="text-xs text-gray-400">· {r.project_name}</span>}
                </div>
                <div className="text-sm font-medium mt-1">{r.subject}</div>
                <div className="text-xs text-gray-400 mt-1 line-clamp-2">{r.body}</div>
                <div className="text-[11px] text-gray-500 mt-1">
                  From {r.raised_by_name} · {r.assigned_to_name ? `assigned to ${r.assigned_to_name}` : 'unassigned'} · {new Date(r.created_at).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
