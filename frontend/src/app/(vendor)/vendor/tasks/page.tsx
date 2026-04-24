'use client';

import { useState } from 'react';
import { Search, CheckCircle, AlertTriangle } from 'lucide-react';
import { PageHeader } from '@/components/layout';
import { Button, Select, DataTable, StatusBadge, Pagination, Modal, Input, NoShowModal } from '@/components/ui';
import { usePaginatedApi, useMutation } from '@/lib/hooks/use-api';
import type { Task } from '@/types';

const STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'assigned', label: 'Assigned' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
  { value: 'failed', label: 'Failed' },
  { value: 'no_show', label: 'No Show' },
];

export default function VendorTasksPage() {
  const [search, setSearch] = useState('');
  const [completeTask, setCompleteTask] = useState<Task | null>(null);
  const [noShowTask, setNoShowTask] = useState<Task | null>(null);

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
    refetch,
  } = usePaginatedApi<Task>('/vendor/tasks', { sort_by: 'scheduled_date', sort_order: 'asc' });

  const columns = [
    {
      key: 'vehicle_vin',
      header: 'Vehicle',
      render: (row: Task) => <span className="font-mono text-xs text-gray-200">{row.vehicle_vin}</span>,
    },
    {
      key: 'type',
      header: 'Type',
      render: (row: Task) => (
        <span className={`badge ${row.type === 'install' ? 'badge-info' : 'badge-warning'}`}>{row.type}</span>
      ),
    },
    { key: 'device_type_code', header: 'Device' },
    {
      key: 'technician_name',
      header: 'Technician',
      render: (row: Task) => <span className="text-sm text-gray-300">{row.technician_name ?? 'Unassigned'}</span>,
    },
    {
      key: 'scheduled_date',
      header: 'Scheduled',
      render: (row: Task) => (
        <span className="text-sm text-gray-400">
          {row.scheduled_date ? new Date(row.scheduled_date).toLocaleDateString() : '—'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row: Task) => <StatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      header: '',
      render: (row: Task) => {
        if (row.status === 'completed' || row.status === 'failed' || row.status === 'cancelled' || row.status === 'no_show') return null;
        return (
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); setCompleteTask(row); }}>
              <CheckCircle className="w-4 h-4 text-success" />
            </Button>
            <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); setNoShowTask(row); }}>
              <AlertTriangle className="w-4 h-4 text-warning" />
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <div>
      <PageHeader title="My Tasks" description={`${total} tasks assigned to your team`} />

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

      <DataTable columns={columns} data={tasks} keyField="id" loading={loading} emptyMessage="No tasks found" />
      <Pagination page={page} totalPages={totalPages} total={total} limit={limit} onPageChange={setPage} />

      {completeTask && (
        <CompleteTaskModal
          task={completeTask}
          onClose={() => setCompleteTask(null)}
          onCompleted={() => { setCompleteTask(null); refetch(); }}
        />
      )}

      {noShowTask && (
        <NoShowModal
          task={noShowTask}
          onClose={() => setNoShowTask(null)}
          onMarked={() => { setNoShowTask(null); refetch(); }}
        />
      )}
    </div>
  );
}

function CompleteTaskModal({ task, onClose, onCompleted }: { task: Task; onClose: () => void; onCompleted: () => void }) {
  const [form, setForm] = useState({
    device_serial: '',
    vin_confirmed: task.vehicle_vin ?? '',
    health_check_passed: true,
    notes: '',
  });

  const { mutate, loading, error } = useMutation('post', `/tasks/${task.id}/complete`);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = await mutate(form);
    if (result) onCompleted();
  };

  return (
    <Modal open={true} onClose={onClose} title="Complete Task" description={`${task.type} — ${task.device_type_code} on ${task.vehicle_vin}`} footer={
      <><Button variant="secondary" onClick={onClose}>Cancel</Button>
      <Button loading={loading} onClick={() => (document.getElementById('complete-form') as HTMLFormElement)?.requestSubmit()}>
        <CheckCircle className="w-4 h-4" /> Complete
      </Button></>
    }>
      <form id="complete-form" onSubmit={handleSubmit} className="space-y-4">
        {error && <div className="p-3 rounded-button bg-error-muted border border-error/30 text-error text-sm">{error}</div>}

        <Input
          label="Device Serial Number"
          required
          value={form.device_serial}
          onChange={(e) => setForm({ ...form, device_serial: e.target.value })}
          placeholder="Scan or enter serial"
          className="font-mono"
        />

        <Input
          label="Confirmed VIN"
          required
          value={form.vin_confirmed}
          onChange={(e) => setForm({ ...form, vin_confirmed: e.target.value })}
          className="font-mono"
        />

        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={form.health_check_passed}
            onChange={(e) => setForm({ ...form, health_check_passed: e.target.checked })}
            className="rounded border-bg-border bg-bg-secondary text-motive-blue focus:ring-motive-blue"
          />
          <span className="text-sm text-gray-300">Device health check passed</span>
        </label>

        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-gray-300">Notes</label>
          <textarea
            className="input-base w-full h-16 resize-none"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
        </div>

        <div className="p-3 bg-info-muted rounded-button text-info text-xs">
          <strong>5-point validation will be performed:</strong> VIN match, serial in project pool, device type match, serial availability, health check.
        </div>
      </form>
    </Modal>
  );
}

