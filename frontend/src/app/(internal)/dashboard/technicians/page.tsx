'use client';

import { useState } from 'react';
import { Plus, Search, Calendar } from 'lucide-react';
import { PageHeader } from '@/components/layout';
import { Button, Input, DataTable, Badge, Pagination, Modal, Select } from '@/components/ui';
import { usePaginatedApi, useMutation, useApi } from '@/lib/hooks/use-api';
import { useHasPermission } from '@/lib/hooks/use-session';
import type { Technician, Task } from '@/types';

export default function TechniciansPage() {
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [selectedTech, setSelectedTech] = useState<string | null>(null);
  const canCreate = useHasPermission('technicians.create');

  const {
    data: technicians,
    loading,
    page,
    totalPages,
    total,
    limit,
    setPage,
    updateFilters,
    refetch,
  } = usePaginatedApi<Technician>('/technicians', { sort_by: 'name', sort_order: 'asc' });

  const columns = [
    {
      key: 'name',
      header: 'Name',
      render: (row: Technician) => <span className="text-sm font-medium text-gray-100">{row.name}</span>,
    },
    {
      key: 'email',
      header: 'Email',
      render: (row: Technician) => <span className="text-sm text-gray-400">{row.email ?? '—'}</span>,
    },
    {
      key: 'phone',
      header: 'Phone',
      render: (row: Technician) => <span className="text-sm text-gray-400">{row.phone ?? '—'}</span>,
    },
    {
      key: 'vendor_id',
      header: 'Type',
      render: (row: Technician) => (
        <Badge variant={row.vendor_id ? 'info' : 'default'}>
          {row.vendor_id ? 'Vendor' : 'Internal'}
        </Badge>
      ),
    },
    {
      key: 'is_active',
      header: 'Status',
      render: (row: Technician) => (
        <Badge variant={row.is_active ? 'success' : 'error'}>
          {row.is_active ? 'Active' : 'Inactive'}
        </Badge>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Technicians"
        description={`${total} technicians`}
        action={canCreate ? (
          <Button onClick={() => setShowCreate(true)}>
            <Plus className="w-4 h-4" /> Add Technician
          </Button>
        ) : undefined}
      />

      <div className="flex items-center gap-3 mb-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
          <input
            type="text"
            placeholder="Search technicians..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              updateFilters({ search: e.target.value || undefined });
            }}
            className="input-base w-full pl-9"
          />
        </div>
      </div>

      <DataTable
        columns={columns}
        data={technicians}
        keyField="id"
        loading={loading}
        onRowClick={(row) => setSelectedTech(row.id as string)}
        emptyMessage="No technicians found"
      />

      <Pagination page={page} totalPages={totalPages} total={total} limit={limit} onPageChange={setPage} />

      <CreateTechnicianModal open={showCreate} onClose={() => setShowCreate(false)} onCreated={() => { setShowCreate(false); refetch(); }} />

      {selectedTech && (
        <TechnicianScheduleModal techId={selectedTech} onClose={() => setSelectedTech(null)} />
      )}
    </div>
  );
}

function CreateTechnicianModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const [form, setForm] = useState({ name: '', email: '', phone: '', vendor_id: '' });
  const { mutate, loading, error } = useMutation<Record<string, string>, Technician>('post', '/technicians');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload: Record<string, string> = { name: form.name, email: form.email, phone: form.phone };
    if (form.vendor_id) payload.vendor_id = form.vendor_id;
    const result = await mutate(payload);
    if (result) {
      setForm({ name: '', email: '', phone: '', vendor_id: '' });
      onCreated();
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Add Technician" footer={
      <><Button variant="secondary" onClick={onClose}>Cancel</Button>
      <Button loading={loading} onClick={() => (document.getElementById('tech-form') as HTMLFormElement)?.requestSubmit()}>Create</Button></>
    }>
      <form id="tech-form" onSubmit={handleSubmit} className="space-y-4">
        {error && <div className="p-3 rounded-button bg-error-muted border border-error/30 text-error text-sm">{error}</div>}
        <Input label="Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <div className="grid grid-cols-2 gap-4">
          <Input label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <Input label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </div>
        <Input label="Vendor ID (optional)" value={form.vendor_id} onChange={(e) => setForm({ ...form, vendor_id: e.target.value })} placeholder="Leave blank for internal technician" />
      </form>
    </Modal>
  );
}

function TechnicianScheduleModal({ techId, onClose }: { techId: string; onClose: () => void }) {
  const { data: schedule } = useApi<Task[]>(`/technicians/${techId}/schedule`);

  return (
    <Modal open={true} onClose={onClose} title="Technician Schedule" size="lg">
      <div className="space-y-3">
        {(schedule ?? []).length === 0 ? (
          <p className="text-sm text-gray-500 text-center py-8">No scheduled tasks</p>
        ) : (
          (schedule ?? []).map((task) => (
            <div key={task.id} className="flex items-center justify-between p-3 bg-bg-elevated rounded-button">
              <div>
                <span className="font-mono text-xs text-gray-200">{task.vehicle_vin}</span>
                <span className="ml-2 text-xs text-gray-400">{task.device_type_code}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-400">
                  {task.scheduled_date ? new Date(task.scheduled_date).toLocaleDateString() : 'TBD'}
                </span>
                <Badge variant={task.type === 'install' ? 'info' : 'warning'}>{task.type}</Badge>
              </div>
            </div>
          ))
        )}
      </div>
    </Modal>
  );
}
