'use client';

import { useState, useMemo, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Search, Download } from 'lucide-react';
import { PageHeader } from '@/components/layout';
import { Button, Select, DataTable, StatusBadge, Pagination } from '@/components/ui';
import { usePaginatedApi } from '@/lib/hooks/use-api';
import type { Task } from '@/types';

const STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'pending', label: 'Pending' },
  { value: 'assigned', label: 'Assigned' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
  { value: 'failed', label: 'Failed' },
  { value: 'cancelled', label: 'Cancelled' },
];

const TYPE_OPTIONS = [
  { value: '', label: 'All Types' },
  { value: 'install', label: 'Install' },
  { value: 'uninstall', label: 'Uninstall' },
];

function TasksContent() {
  const searchParams = useSearchParams();
  const initialStatus = searchParams.get('status') ?? undefined;
  const [search, setSearch] = useState('');

  const {
    data: tasks,
    loading,
    page,
    totalPages,
    total,
    limit,
    setPage,
    filters,
    updateFilters,
  } = usePaginatedApi<Task>('/tasks', { sort_by: 'created_at', status: initialStatus });

  const handleExport = () => {
    const backendUrl = process.env.NEXT_PUBLIC_API_URL ?? '';
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined) params.set(k, String(v));
    });
    window.open(`${backendUrl}/api/v1/tasks/export?${params}`, '_blank');
  };

  const columns = useMemo(() => [
    {
      key: 'vehicle_vin',
      header: 'Vehicle',
      render: (row: Task) => <span className="mono text-[#F4F4F5]">{row.vehicle_vin}</span>,
    },
    {
      key: 'type',
      header: 'Type',
      render: (row: Task) => (
        <span className={row.type === 'install' ? 'badge-info' : 'badge-warning'}>
          {row.type}
        </span>
      ),
    },
    { key: 'device_type_code', header: 'Device' },
    {
      key: 'device_serial',
      header: 'Serial',
      render: (row: Task) => (
        <span className="mono text-[#A1A1AA]">{row.device_serial ?? '—'}</span>
      ),
    },
    {
      key: 'vendor_name',
      header: 'Vendor',
      render: (row: Task) => (
        <span className="text-[13px] text-[#A1A1AA]">{row.vendor_name ?? <span className="text-[#52525B]">Unassigned</span>}</span>
      ),
    },
    {
      key: 'technician_name',
      header: 'Technician',
      render: (row: Task) => <span className="text-[13px] text-[#A1A1AA]">{row.technician_name ?? '—'}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row: Task) => <StatusBadge status={row.status} />,
    },
    {
      key: 'scheduled_date',
      header: 'Scheduled',
      render: (row: Task) => (
        <span className="text-[12px] text-[#71717A]">
          {row.scheduled_date ? new Date(row.scheduled_date).toLocaleDateString() : '—'}
        </span>
      ),
    },
  ], []);

  return (
    <div>
      <PageHeader
        title="Tasks"
        description={`${total} total tasks`}
        action={
          <Button variant="secondary" onClick={handleExport}>
            <Download className="w-4 h-4" /> Export CSV
          </Button>
        }
      />

      <div className="flex items-center gap-2 px-6 py-3 border-b border-[#1F1F24]">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#52525B]" />
          <input
            type="text"
            placeholder="Search by VIN or serial…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              updateFilters({ search: e.target.value || undefined });
            }}
            className="input-base w-full pl-8 h-[30px] text-[12px]"
          />
        </div>
        <Select
          options={STATUS_OPTIONS}
          value={(filters.status as string) ?? ''}
          onChange={(e) => updateFilters({ status: e.target.value || undefined })}
          className="w-36"
        />
        <Select
          options={TYPE_OPTIONS}
          value={(filters.type as string) ?? ''}
          onChange={(e) => updateFilters({ type: e.target.value || undefined })}
          className="w-28"
        />
      </div>

      <div className="px-6 py-4">
      <DataTable
        columns={columns}
        data={tasks}
        keyField="id"
        loading={loading}
        emptyMessage="No tasks found"
      />

      <div className="mt-3">
      <Pagination
        page={page}
        totalPages={totalPages}
        total={total}
        limit={limit}
        onPageChange={setPage}
      />
      </div>
      </div>
    </div>
  );
}

export default function TasksPage() {
  return (
    <Suspense>
      <TasksContent />
    </Suspense>
  );
}
