'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ClipboardList, Plus } from 'lucide-react';
import { PageHeader } from '@/components/layout';
import { Card, Button, Badge, Select } from '@/components/ui';
import { usePaginatedApi } from '@/lib/hooks/use-api';

interface WorkOrder {
  id: string; code: string; name: string;
  project_id: string; project_name: string;
  vendor_id: string | null; vendor_name: string | null;
  status: string;
  vehicle_count: number; task_count: number; completed_tasks: number;
  coupa_po_number: string | null;
  target_end_date: string | null;
}

const STATUS_VARIANT: Record<string, 'default' | 'success' | 'warning' | 'error' | 'info'> = {
  draft: 'default', po_pending: 'warning', po_approved: 'info',
  in_progress: 'info', completed: 'success',
  cancelled: 'default', po_rejected: 'error',
};

export default function WorkOrdersPage() {
  const [statusFilter, setStatusFilter] = useState<string>('');
  const { data: wos, loading, filters, updateFilters } = usePaginatedApi<WorkOrder>('/work-orders');

  const setStatus = (v: string) => {
    setStatusFilter(v);
    updateFilters({ status: v || undefined });
  };

  return (
    <div>
      <PageHeader
        title="Work Orders"
        description="Partner-facing work orders. One per (project, vendor) pairing."
      />
      <div className="mb-3 flex items-center gap-3">
        <Select value={statusFilter} onChange={(e) => setStatus(e.target.value)} options={[
          { value: '', label: 'All statuses' },
          { value: 'draft', label: 'Draft' },
          { value: 'po_pending', label: 'PO Pending' },
          { value: 'po_approved', label: 'PO Approved' },
          { value: 'in_progress', label: 'In Progress' },
          { value: 'completed', label: 'Completed' },
          { value: 'cancelled', label: 'Cancelled' },
          { value: 'po_rejected', label: 'PO Rejected' },
        ]} />
      </div>

      <Card padding={false}>
        {loading ? (
          <div className="p-6 text-sm text-gray-500">Loading…</div>
        ) : !wos.length ? (
          <div className="p-10 text-center">
            <ClipboardList className="w-10 h-10 mx-auto mb-2 text-gray-600" />
            <div className="text-sm text-gray-500">No work orders</div>
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {wos.map((wo) => (
              <Link key={wo.id} href={`/dashboard/work-orders/${wo.id}`}
                className="block p-4 hover:bg-[rgba(255,255,255,0.02)]">
                <div className="flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-mono text-xs text-gray-500">{wo.code}</span>
                      <Badge variant={STATUS_VARIANT[wo.status] ?? 'default'}>{wo.status}</Badge>
                      {wo.coupa_po_number && (
                        <span className="text-[11px] text-gray-500 font-mono">PO {wo.coupa_po_number}</span>
                      )}
                    </div>
                    <div className="text-sm truncate">{wo.name}</div>
                    <div className="text-xs text-gray-500 mt-1">
                      {wo.project_name} · {wo.vendor_name ?? 'Unassigned vendor'}
                    </div>
                  </div>
                  <div className="text-right text-xs text-gray-500">
                    <div>{wo.completed_tasks}/{wo.task_count} tasks</div>
                    <div>{wo.vehicle_count} vehicles</div>
                    {wo.target_end_date && <div>due {wo.target_end_date}</div>}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
