'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search } from 'lucide-react';
import { PageHeader } from '@/components/layout';
import { Select, DataTable, StatusBadge, Pagination } from '@/components/ui';
import { usePaginatedApi } from '@/lib/hooks/use-api';
import type { Vehicle } from '@/types';

const STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'pending', label: 'Pending' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
  { value: 'on_hold', label: 'On Hold' },
  { value: 'cancelled', label: 'Cancelled' },
];

export default function VehiclesPage() {
  const router = useRouter();
  const [search, setSearch] = useState('');

  const {
    data: vehicles,
    loading,
    page,
    totalPages,
    total,
    limit,
    setPage,
    filters,
    updateFilters,
  } = usePaginatedApi<Vehicle>('/vehicles', { sort_by: 'created_at' });

  const columns = [
    {
      key: 'vin',
      header: 'VIN',
      render: (row: Vehicle) => <span className="font-mono text-xs text-gray-200">{row.vin}</span>,
    },
    {
      key: 'vehicle',
      header: 'Vehicle',
      render: (row: Vehicle) => (
        <span className="text-sm text-gray-300">
          {[row.year, row.make, row.model].filter(Boolean).join(' ') || '—'}
        </span>
      ),
    },
    {
      key: 'location',
      header: 'Location',
      render: (row: Vehicle) => (
        <span className="text-sm text-gray-400">
          {[row.location_city, row.location_state].filter(Boolean).join(', ') || '—'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row: Vehicle) => <StatusBadge status={row.status} />,
    },
    {
      key: 'created_at',
      header: 'Added',
      render: (row: Vehicle) => (
        <span className="text-sm text-gray-500">
          {new Date(row.created_at).toLocaleDateString()}
        </span>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Vehicles"
        description={`${total} vehicles across all projects`}
      />

      <div className="flex items-center gap-3 mb-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
          <input
            type="text"
            placeholder="Search by VIN..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              updateFilters({ search: e.target.value || undefined });
            }}
            className="input-base w-full pl-9"
          />
        </div>
        <Select
          options={STATUS_OPTIONS}
          value={(filters.status as string) ?? ''}
          onChange={(e) => updateFilters({ status: e.target.value || undefined })}
          className="w-40"
        />
      </div>

      <DataTable
        columns={columns}
        data={vehicles}
        keyField="id"
        loading={loading}
        onRowClick={(row) => router.push(`/dashboard/vehicles/${row.id}`)}
        emptyMessage="No vehicles found"
      />

      <Pagination
        page={page}
        totalPages={totalPages}
        total={total}
        limit={limit}
        onPageChange={setPage}
      />
    </div>
  );
}
