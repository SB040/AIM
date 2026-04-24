'use client';

import { useState } from 'react';
import { Search } from 'lucide-react';
import { PageHeader } from '@/components/layout';
import { Select, DataTable, StatusBadge, Pagination, Card, StatCard } from '@/components/ui';
import { usePaginatedApi, useApi } from '@/lib/hooks/use-api';
import type { Vehicle } from '@/types';

type Tab = 'all' | 'enrolled' | 'not_enrolled';

const TAB_OPTIONS: { key: Tab; label: string }[] = [
  { key: 'all', label: 'All Fleet' },
  { key: 'enrolled', label: 'In Program' },
  { key: 'not_enrolled', label: 'Not Enrolled' },
];

const STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'pending', label: 'Pending' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
  { value: 'not_enrolled', label: 'Not Enrolled' },
];

interface FleetSummary {
  total_fleet: number;
  enrolled: number;
  not_enrolled: number;
}

export default function CustomerVehiclesPage() {
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<Tab>('all');
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);

  const { data: summary } = useApi<FleetSummary>('/portal/fleet-summary');

  const enrolledParam =
    activeTab === 'enrolled' ? 'true' : activeTab === 'not_enrolled' ? 'false' : undefined;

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
  } = usePaginatedApi<Vehicle>('/portal/vehicles', {
    sort_by: 'created_at',
    ...(enrolledParam !== undefined ? { enrolled: enrolledParam } : {}),
  });

  function handleTabChange(tab: Tab) {
    setActiveTab(tab);
    setSearch('');
    const enrolled = tab === 'enrolled' ? 'true' : tab === 'not_enrolled' ? 'false' : undefined;
    updateFilters({ search: undefined, status: undefined, enrolled });
  }

  const columns = [
    {
      key: 'fleet_number',
      header: 'Fleet #',
      render: (row: Vehicle) => (
        <span className="font-mono text-xs text-gray-400">{row.fleet_number ?? '—'}</span>
      ),
    },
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
  ];

  return (
    <div>
      <PageHeader
        title="My Vehicles"
        description="Full fleet overview — track installation status and manage unassigned vehicles"
      />

      {/* Fleet summary stat cards */}
      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <StatCard label="Total Fleet" value={summary.total_fleet.toLocaleString()} />
          <StatCard label="Enrolled for Installation" value={summary.enrolled.toLocaleString()} />
          <StatCard label="Not Enrolled" value={summary.not_enrolled.toLocaleString()} />
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 mb-4 border-b border-bg-border">
        {TAB_OPTIONS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => handleTabChange(tab.key)}
            className={`px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-px ${
              activeTab === tab.key
                ? 'border-violet-500 text-violet-400'
                : 'border-transparent text-gray-400 hover:text-gray-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 mb-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
          <input
            type="text"
            placeholder="Search by VIN or fleet #..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              updateFilters({ search: e.target.value || undefined });
            }}
            className="input-base w-full pl-9"
          />
        </div>
        {activeTab !== 'not_enrolled' && (
          <Select
            options={STATUS_OPTIONS.filter((o) => o.value !== 'not_enrolled')}
            value={(filters.status as string) ?? ''}
            onChange={(e) => updateFilters({ status: e.target.value || undefined })}
            className="w-44"
          />
        )}
        <span className="text-xs text-gray-500 ml-auto">
          {total} vehicle{total !== 1 ? 's' : ''} shown
        </span>
      </div>

      <Card className="p-0 overflow-hidden">
        <DataTable
          columns={columns}
          data={vehicles}
          keyField="id"
          loading={loading}
          onRowClick={(row) => setSelectedVehicle(row as unknown as Vehicle)}
          emptyMessage="No vehicles found"
        />
      </Card>

      <Pagination page={page} totalPages={totalPages} total={total} limit={limit} onPageChange={setPage} />

      {selectedVehicle && (
        <VehicleDetailPanel vehicle={selectedVehicle} onClose={() => setSelectedVehicle(null)} />
      )}
    </div>
  );
}

function VehicleDetailPanel({ vehicle, onClose }: { vehicle: Vehicle; onClose: () => void }) {
  const isEnrolled = !!vehicle.project_id;

  const { data: devices } = useApi<Array<{ device_serial: string; device_type_code: string; installed_at: string }>>(
    isEnrolled ? `/portal/vehicles/${vehicle.id}/devices` : '/noop',
  );

  return (
    <div className="fixed inset-y-0 right-0 w-96 bg-bg-secondary border-l border-bg-border shadow-elevated z-50 overflow-y-auto animate-in">
      <div className="p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold text-gray-100">Vehicle Details</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-300 text-xl leading-none">&times;</button>
        </div>

        <dl className="space-y-3 text-sm">
          {vehicle.fleet_number && (
            <div><dt className="text-gray-500">Fleet #</dt><dd className="font-mono text-gray-200">{vehicle.fleet_number}</dd></div>
          )}
          <div><dt className="text-gray-500">VIN</dt><dd className="font-mono text-gray-200 break-all">{vehicle.vin}</dd></div>
          <div><dt className="text-gray-500">Status</dt><dd><StatusBadge status={vehicle.status} /></dd></div>
          <div><dt className="text-gray-500">Vehicle</dt><dd className="text-gray-200">{[vehicle.year, vehicle.make, vehicle.model].filter(Boolean).join(' ') || '—'}</dd></div>
          {vehicle.color && <div><dt className="text-gray-500">Color</dt><dd className="text-gray-200">{vehicle.color}</dd></div>}
          <div>
            <dt className="text-gray-500">Location</dt>
            <dd className="text-gray-200">
              {[vehicle.location_address, vehicle.location_city, vehicle.location_state, vehicle.location_zip].filter(Boolean).join(', ') || '—'}
            </dd>
          </div>
          {vehicle.location_contact_name && (
            <div>
              <dt className="text-gray-500">Site Contact</dt>
              <dd className="text-gray-200">{vehicle.location_contact_name}</dd>
              {vehicle.location_contact_phone && <dd className="text-gray-400 text-xs">{vehicle.location_contact_phone}</dd>}
            </div>
          )}
          {vehicle.uninstall_required && (
            <div><dt className="text-gray-500">Uninstall Required</dt><dd className="text-warning text-xs font-medium">Yes — existing device present</dd></div>
          )}
          {vehicle.notes && (
            <div><dt className="text-gray-500">Notes</dt><dd className="text-gray-300 text-xs">{vehicle.notes}</dd></div>
          )}
        </dl>

        {isEnrolled && devices && devices.length > 0 && (
          <div className="mt-6">
            <h3 className="text-sm font-semibold text-gray-300 mb-2">Installed Devices</h3>
            <div className="space-y-2">
              {devices.map((d) => (
                <div key={d.device_serial} className="p-2 bg-bg-elevated rounded-button text-xs">
                  <span className="font-mono text-gray-200">{d.device_serial}</span>
                  <span className="ml-2 text-gray-500">{d.device_type_code}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {!isEnrolled && (
          <div className="mt-6 p-3 bg-bg-elevated rounded-button text-xs text-gray-400 border border-bg-border">
            This vehicle has not been submitted for installation. Use <span className="text-violet-400">Upload Vehicles</span> to add it to a project.
          </div>
        )}
      </div>
    </div>
  );
}
