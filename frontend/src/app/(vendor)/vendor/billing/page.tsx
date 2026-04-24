'use client';

import { PageHeader } from '@/components/layout';
import { DataTable, StatusBadge, Pagination, Select } from '@/components/ui';
import { usePaginatedApi } from '@/lib/hooks/use-api';
import { formatCents } from '@/lib/auth/helpers';
import type { BillingSummary } from '@/types';

const STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'draft', label: 'Draft' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'approved', label: 'Approved' },
  { value: 'synced', label: 'Synced' },
];

export default function VendorBillingPage() {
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
  } = usePaginatedApi<BillingSummary>('/vendor/billing', { sort_by: 'created_at', sort_order: 'desc' });

  const columns = [
    {
      key: 'project_name',
      header: 'Project',
      render: (row: BillingSummary) => <span className="text-sm font-medium text-gray-100">{row.project_name ?? '—'}</span>,
    },
    {
      key: 'period',
      header: 'Period',
      render: (row: BillingSummary) => (
        <span className="text-xs text-gray-400">
          {new Date(row.period_start).toLocaleDateString()} — {new Date(row.period_end).toLocaleDateString()}
        </span>
      ),
    },
    {
      key: 'counts',
      header: 'Tasks',
      render: (row: BillingSummary) => (
        <span className="text-xs text-gray-400">
          {row.install_count}i / {row.uninstall_count}u / {row.no_show_count}ns
        </span>
      ),
    },
    {
      key: 'total_amount_cents',
      header: 'Total',
      render: (row: BillingSummary) => (
        <span className="text-sm font-semibold text-gray-100">{formatCents(row.total_amount_cents)}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row: BillingSummary) => <StatusBadge status={row.status} />,
    },
  ];

  return (
    <div>
      <PageHeader title="Billing" description="View billing summaries for your completed work" />

      <div className="flex items-center gap-3 mb-4">
        <Select
          options={STATUS_OPTIONS}
          value={(filters.status as string) ?? ''}
          onChange={(e) => updateFilters({ status: e.target.value || undefined })}
          className="w-40"
        />
      </div>

      <DataTable columns={columns} data={summaries} keyField="id" loading={loading} emptyMessage="No billing records" />
      <Pagination page={page} totalPages={totalPages} total={total} limit={limit} onPageChange={setPage} />
    </div>
  );
}
