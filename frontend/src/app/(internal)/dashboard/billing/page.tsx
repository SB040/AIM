'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, DollarSign, CheckCircle, XCircle, Send } from 'lucide-react';
import { PageHeader } from '@/components/layout';
import { Button, Select, DataTable, StatusBadge, Pagination, Card, StatCard, Modal } from '@/components/ui';
import { usePaginatedApi, useApi, useMutation } from '@/lib/hooks/use-api';
import { formatCents } from '@/lib/auth/helpers';
import type { BillingSummary } from '@/types';

const STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'draft', label: 'Draft' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'synced', label: 'Synced to Coupa' },
];

export default function BillingPage() {
  const router = useRouter();
  const [selectedSummary, setSelectedSummary] = useState<BillingSummary | null>(null);

  const {
    data: summaries,
    loading,
    page,
    totalPages,
    total,
    limit,
    setPage,
    filters,
    updateFilters,
    refetch,
  } = usePaginatedApi<BillingSummary>('/billing', { sort_by: 'created_at', sort_order: 'desc' });

  const columns = [
    {
      key: 'project_name',
      header: 'Project',
      render: (row: BillingSummary) => <span className="text-[13px] font-medium text-[#F4F4F5]">{row.project_name ?? '—'}</span>,
    },
    {
      key: 'vendor_name',
      header: 'Vendor',
      render: (row: BillingSummary) => <span className="text-[13px] text-[#A1A1AA]">{row.vendor_name ?? '—'}</span>,
    },
    {
      key: 'period',
      header: 'Period',
      render: (row: BillingSummary) => (
        <span className="text-[12px] text-[#71717A]">
          {new Date(row.period_start).toLocaleDateString()} – {new Date(row.period_end).toLocaleDateString()}
        </span>
      ),
    },
    {
      key: 'counts',
      header: 'Tasks',
      render: (row: BillingSummary) => (
        <div className="text-[12px] text-[#71717A] space-y-0.5 tabular-nums">
          <div>{row.install_count} installs</div>
          <div>{row.uninstall_count} uninstalls</div>
          {row.no_show_count > 0 && <div className="text-[#F59E0B]">{row.no_show_count} no-shows</div>}
        </div>
      ),
    },
    {
      key: 'total_amount_cents',
      header: 'Total',
      render: (row: BillingSummary) => (
        <span className="text-[13px] font-semibold text-[#F4F4F5] tabular-nums">{formatCents(row.total_amount_cents)}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row: BillingSummary) => <StatusBadge status={row.status} />,
    },
    {
      key: 'coupa',
      header: 'Coupa',
      render: (row: BillingSummary) => (
        <span className="mono text-[11px] text-[#52525B]">
          {row.coupa_invoice_id ? `INV: ${row.coupa_invoice_id}` : '—'}
        </span>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Billing"
        description="Vendor billing summaries and Coupa sync"
      />

      <div className="flex items-center gap-2 px-6 py-3 border-b border-[#1F1F24]">
        <Select
          options={STATUS_OPTIONS}
          value={(filters.status as string) ?? ''}
          onChange={(e) => updateFilters({ status: e.target.value || undefined })}
          className="w-40"
        />
      </div>

      <div className="px-6 py-4">
      <DataTable
        columns={columns}
        data={summaries}
        keyField="id"
        loading={loading}
        onRowClick={(row) => setSelectedSummary(row as unknown as BillingSummary)}
        emptyMessage="No billing summaries found"
      />

      <div className="mt-3">
      <Pagination page={page} totalPages={totalPages} total={total} limit={limit} onPageChange={setPage} />
      </div>
      </div>

      {selectedSummary && (
        <BillingDetailModal
          summary={selectedSummary}
          onClose={() => setSelectedSummary(null)}
          onUpdated={() => {
            setSelectedSummary(null);
            refetch();
          }}
        />
      )}
    </div>
  );
}

function BillingDetailModal({
  summary,
  onClose,
  onUpdated,
}: {
  summary: BillingSummary;
  onClose: () => void;
  onUpdated: () => void;
}) {
  const { mutate: submit, loading: submitting } = useMutation('patch', `/billing/${summary.id}/submit`);
  const { mutate: approve, loading: approving } = useMutation('patch', `/billing/${summary.id}/approve`);
  const { mutate: reject, loading: rejecting } = useMutation('patch', `/billing/${summary.id}/reject`);
  const { mutate: syncCoupa, loading: syncing } = useMutation('post', `/coupa/push/${summary.id}`);

  const { data: lineItems } = useApi<Array<{
    id: string; task_id: string; type: string; device_type_code: string; amount_cents: number;
  }>>(`/billing/${summary.id}/line-items`);

  return (
    <Modal open={true} onClose={onClose} title="Billing Summary" size="lg" footer={
      <div className="flex items-center gap-2 w-full justify-between">
        <div className="flex gap-2">
          {summary.status === 'draft' && (
            <Button loading={submitting} onClick={async () => { await submit(); onUpdated(); }}>
              <Send className="w-4 h-4" /> Submit
            </Button>
          )}
          {summary.status === 'submitted' && (
            <>
              <Button loading={approving} onClick={async () => { await approve(); onUpdated(); }}>
                <CheckCircle className="w-4 h-4" /> Approve
              </Button>
              <Button variant="danger" loading={rejecting} onClick={async () => { await reject(); onUpdated(); }}>
                <XCircle className="w-4 h-4" /> Reject
              </Button>
            </>
          )}
          {summary.status === 'approved' && !summary.coupa_invoice_id && (
            <Button loading={syncing} onClick={async () => { await syncCoupa(); onUpdated(); }}>
              Sync to Coupa
            </Button>
          )}
        </div>
        <Button variant="secondary" onClick={onClose}>Close</Button>
      </div>
    }>
      <div className="space-y-5">
        {/* Summary */}
        <div className="grid grid-cols-3 gap-3">
          <div className="kpi-tile !p-3.5">
            <p className="kpi-tile-label">Installs</p>
            <p className="text-[22px] font-semibold text-[#F4F4F5] leading-tight mt-1 tabular-nums">{summary.install_count}</p>
            <p className="text-[11px] text-[#71717A] mt-0.5">{formatCents(summary.install_cost_cents)}</p>
          </div>
          <div className="kpi-tile !p-3.5">
            <p className="kpi-tile-label">Uninstalls</p>
            <p className="text-[22px] font-semibold text-[#F4F4F5] leading-tight mt-1 tabular-nums">{summary.uninstall_count}</p>
            <p className="text-[11px] text-[#71717A] mt-0.5">{formatCents(summary.uninstall_cost_cents)}</p>
          </div>
          <div className="kpi-tile !p-3.5">
            <p className="kpi-tile-label">No-Shows</p>
            <p className="text-[22px] font-semibold text-[#F59E0B] leading-tight mt-1 tabular-nums">{summary.no_show_count}</p>
            <p className="text-[11px] text-[#71717A] mt-0.5">{formatCents(summary.no_show_cost_cents)}</p>
          </div>
        </div>

        <div className="flex justify-between items-center py-3 border-t border-[#1F1F24]">
          <span className="text-[13px] text-[#71717A]">Total Amount</span>
          <span className="text-[20px] font-semibold text-[#F4F4F5] tabular-nums">{formatCents(summary.total_amount_cents)}</span>
        </div>

        {/* Line Items */}
        {lineItems && lineItems.length > 0 && (
          <div>
            <h4 className="text-[12px] font-semibold text-[#A1A1AA] uppercase tracking-wider mb-2">Line Items</h4>
            <div className="max-h-56 overflow-y-auto divide-y divide-[#1F1F24] rounded-lg border border-[#1F1F24]">
              {lineItems.map((item) => (
                <div key={item.id} className="flex items-center justify-between px-3 py-2">
                  <span className="text-[12px] text-[#71717A]">{item.type} — {item.device_type_code}</span>
                  <span className="text-[12px] text-[#F4F4F5] font-medium tabular-nums">{formatCents(item.amount_cents)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Coupa Info */}
        {summary.coupa_invoice_id && (
          <div className="pt-4 border-t border-[#1F1F24] space-y-1">
            <p className="text-[13px] text-[#71717A]">Coupa Invoice: <span className="mono text-[#F4F4F5]">{summary.coupa_invoice_id}</span></p>
            {summary.coupa_po_number && (
              <p className="text-[13px] text-[#71717A]">PO Number: <span className="mono text-[#F4F4F5]">{summary.coupa_po_number}</span></p>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
