'use client';

import { useState } from 'react';
import { Search, Download, Filter } from 'lucide-react';
import { PageHeader } from '@/components/layout';
import { Button, Input, Select, DataTable, Badge, Pagination } from '@/components/ui';
import { usePaginatedApi } from '@/lib/hooks/use-api';
import type { AuditLog } from '@/types';

const ACTION_OPTIONS = [
  { value: '', label: 'All Actions' },
  { value: 'create', label: 'Create' },
  { value: 'update', label: 'Update' },
  { value: 'delete', label: 'Delete' },
  { value: 'status_change', label: 'Status Change' },
  { value: 'complete', label: 'Complete' },
];

const MODULE_OPTIONS = [
  { value: '', label: 'All Modules' },
  { value: 'projects', label: 'Projects' },
  { value: 'vehicles', label: 'Vehicles' },
  { value: 'tasks', label: 'Tasks' },
  { value: 'vendors', label: 'Vendors' },
  { value: 'billing', label: 'Billing' },
  { value: 'auth', label: 'Auth' },
];

export default function AuditPage() {
  const [search, setSearch] = useState('');

  const {
    data: logs,
    loading,
    page,
    totalPages,
    total,
    limit,
    setPage,
    filters,
    updateFilters,
  } = usePaginatedApi<AuditLog>('/audit', { sort_by: 'created_at', sort_order: 'desc' });

  const handleExport = () => {
    const backendUrl = process.env.NEXT_PUBLIC_API_URL ?? '';
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined) params.set(k, String(v));
    });
    window.open(`${backendUrl}/api/v1/audit/export?${params}`, '_blank');
  };

  const actionColors: Record<string, 'success' | 'info' | 'warning' | 'error' | 'default'> = {
    create: 'success',
    update: 'info',
    delete: 'error',
    status_change: 'warning',
    complete: 'success',
  };

  const columns = [
    {
      key: 'created_at',
      header: 'Timestamp',
      render: (row: AuditLog) => (
        <span className="text-xs text-gray-400 whitespace-nowrap">
          {new Date(row.created_at).toLocaleString()}
        </span>
      ),
    },
    {
      key: 'module',
      header: 'Module',
      render: (row: AuditLog) => <span className="text-sm text-gray-300 capitalize">{row.module}</span>,
    },
    {
      key: 'action',
      header: 'Action',
      render: (row: AuditLog) => (
        <Badge variant={actionColors[row.action] ?? 'default'}>
          {row.action.replace(/_/g, ' ')}
        </Badge>
      ),
    },
    {
      key: 'entity',
      header: 'Entity',
      render: (row: AuditLog) => (
        <div className="text-sm">
          <span className="text-gray-300 capitalize">{row.entity_type}</span>
          <span className="text-gray-500 ml-1 font-mono text-xs">{row.entity_id.slice(0, 8)}</span>
        </div>
      ),
    },
    {
      key: 'actor_email',
      header: 'Actor',
      render: (row: AuditLog) => (
        <span className="text-sm text-gray-400">{row.actor_email ?? 'System'}</span>
      ),
    },
    {
      key: 'changes',
      header: 'Changes',
      render: (row: AuditLog) => {
        if (!row.changes) return <span className="text-gray-500">—</span>;
        const keys = Object.keys(row.changes);
        return (
          <span className="text-xs text-gray-400">
            {keys.length} field{keys.length !== 1 ? 's' : ''} changed
          </span>
        );
      },
    },
  ];

  return (
    <div>
      <PageHeader
        title="Audit Log"
        description="Immutable record of all system changes"
        action={
          <Button variant="secondary" onClick={handleExport}>
            <Download className="w-4 h-4" /> Export CSV
          </Button>
        }
      />

      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
          <input
            type="text"
            placeholder="Search by entity or actor..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              updateFilters({ search: e.target.value || undefined });
            }}
            className="input-base w-full pl-9"
          />
        </div>
        <Select
          options={MODULE_OPTIONS}
          value={(filters.module as string) ?? ''}
          onChange={(e) => updateFilters({ module: e.target.value || undefined })}
          className="w-36"
        />
        <Select
          options={ACTION_OPTIONS}
          value={(filters.action as string) ?? ''}
          onChange={(e) => updateFilters({ action: e.target.value || undefined })}
          className="w-40"
        />
        <input
          type="date"
          className="input-base"
          value={(filters.date_from as string) ?? ''}
          onChange={(e) => updateFilters({ date_from: e.target.value || undefined })}
          placeholder="From"
        />
        <input
          type="date"
          className="input-base"
          value={(filters.date_to as string) ?? ''}
          onChange={(e) => updateFilters({ date_to: e.target.value || undefined })}
          placeholder="To"
        />
      </div>

      <DataTable
        columns={columns}
        data={logs}
        keyField="id"
        loading={loading}
        emptyMessage="No audit logs found"
      />

      <Pagination page={page} totalPages={totalPages} total={total} limit={limit} onPageChange={setPage} />
    </div>
  );
}
