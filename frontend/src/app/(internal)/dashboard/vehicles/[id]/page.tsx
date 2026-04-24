'use client';

import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, MapPin } from 'lucide-react';
import { PageHeader } from '@/components/layout';
import { Card, Button, StatusBadge, DataTable } from '@/components/ui';
import { useApi } from '@/lib/hooks/use-api';
import type { Vehicle, Task } from '@/types';

export default function VehicleDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const { data: vehicle, loading } = useApi<Vehicle>(`/vehicles/${id}`);
  const { data: tasks } = useApi<Task[]>(`/vehicles/${id}/tasks`);
  const { data: devices } = useApi<Array<{ device_serial: string; device_type_code: string; installed_at: string }>>(
    `/vehicles/${id}/devices`,
  );

  if (loading || !vehicle) {
    return (
      <div>
        <PageHeader title="Loading..." />
        <Card className="animate-pulse"><div className="h-48" /></Card>
      </div>
    );
  }

  const taskColumns = [
    {
      key: 'type',
      header: 'Type',
      render: (row: Task) => (
        <span className={`badge ${row.type === 'install' ? 'badge-info' : 'badge-warning'}`}>
          {row.type}
        </span>
      ),
    },
    { key: 'device_type_code', header: 'Device' },
    {
      key: 'device_serial',
      header: 'Serial',
      render: (row: Task) => (
        <span className="font-mono text-xs text-gray-300">{row.device_serial ?? '—'}</span>
      ),
    },
    {
      key: 'vendor_name',
      header: 'Vendor',
      render: (row: Task) => <span className="text-sm text-gray-300">{row.vendor_name ?? 'Unassigned'}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row: Task) => <StatusBadge status={row.status} />,
    },
  ];

  return (
    <div>
      <PageHeader
        title={vehicle.vin}
        breadcrumbs={[
          { label: 'Vehicles', href: '/dashboard/vehicles' },
          { label: vehicle.vin },
        ]}
        action={
          <Button variant="ghost" onClick={() => router.back()}>
            <ArrowLeft className="w-4 h-4" /> Back
          </Button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        {/* Vehicle Info */}
        <Card className="lg:col-span-2">
          <h3 className="text-lg font-semibold text-gray-100 mb-4">Vehicle Details</h3>
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-gray-500">VIN</dt>
              <dd className="font-mono text-gray-200">{vehicle.vin}</dd>
            </div>
            <div>
              <dt className="text-gray-500">Status</dt>
              <dd><StatusBadge status={vehicle.status} /></dd>
            </div>
            <div>
              <dt className="text-gray-500">Year</dt>
              <dd className="text-gray-200">{vehicle.year ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-gray-500">Make</dt>
              <dd className="text-gray-200">{vehicle.make ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-gray-500">Model</dt>
              <dd className="text-gray-200">{vehicle.model ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-gray-500">Color</dt>
              <dd className="text-gray-200">{vehicle.color ?? '—'}</dd>
            </div>
          </dl>
        </Card>

        {/* Location */}
        <Card>
          <h3 className="text-lg font-semibold text-gray-100 mb-4 flex items-center gap-2">
            <MapPin className="w-4 h-4 text-motive-cyan" /> Location
          </h3>
          <div className="text-sm space-y-1">
            <p className="text-gray-200">{vehicle.location_address ?? '—'}</p>
            <p className="text-gray-400">
              {[vehicle.location_city, vehicle.location_state, vehicle.location_zip]
                .filter(Boolean)
                .join(', ') || 'No location set'}
            </p>
          </div>
        </Card>
      </div>

      {/* Installed Devices */}
      {devices && devices.length > 0 && (
        <Card className="mb-6">
          <h3 className="text-lg font-semibold text-gray-100 mb-4">Installed Devices</h3>
          <div className="space-y-2">
            {devices.map((d) => (
              <div key={d.device_serial} className="flex items-center justify-between py-2 border-b border-bg-border last:border-0">
                <div>
                  <span className="font-mono text-xs text-gray-200">{d.device_serial}</span>
                  <span className="ml-2 badge badge-info">{d.device_type_code}</span>
                </div>
                <span className="text-xs text-gray-500">
                  Installed {new Date(d.installed_at).toLocaleDateString()}
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Tasks */}
      <h3 className="text-lg font-semibold text-gray-100 mb-3">Tasks</h3>
      <DataTable
        columns={taskColumns}
        data={tasks ?? []}
        keyField="id"
        emptyMessage="No tasks for this vehicle"
      />
    </div>
  );
}
