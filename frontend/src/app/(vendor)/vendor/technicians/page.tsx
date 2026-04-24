'use client';

import { useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { PageHeader } from '@/components/layout';
import { Button, Input, DataTable, Badge, Pagination, Modal } from '@/components/ui';
import { usePaginatedApi, useMutation } from '@/lib/hooks/use-api';
import type { Technician } from '@/types';

export default function VendorTechniciansPage() {
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);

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
  } = usePaginatedApi<Technician>('/vendor/technicians', { sort_by: 'name', sort_order: 'asc' });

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
      key: 'is_active',
      header: 'Status',
      render: (row: Technician) => (
        <Badge variant={row.is_active ? 'success' : 'error'}>{row.is_active ? 'Active' : 'Inactive'}</Badge>
      ),
    },
  ];

  return (
    <div>
      <PageHeader title="Technicians" description={`${total} technicians in your team`} action={
        <Button onClick={() => setShowCreate(true)}><Plus className="w-4 h-4" /> Add Technician</Button>
      } />

      <div className="flex items-center gap-3 mb-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
          <input type="text" placeholder="Search..." value={search}
            onChange={(e) => { setSearch(e.target.value); updateFilters({ search: e.target.value || undefined }); }}
            className="input-base w-full pl-9" />
        </div>
      </div>

      <DataTable columns={columns} data={technicians} keyField="id" loading={loading} emptyMessage="No technicians" />
      <Pagination page={page} totalPages={totalPages} total={total} limit={limit} onPageChange={setPage} />

      <CreateTechModal open={showCreate} onClose={() => setShowCreate(false)} onCreated={() => { setShowCreate(false); refetch(); }} />
    </div>
  );
}

function CreateTechModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const [form, setForm] = useState({ name: '', email: '', phone: '' });
  const { mutate, loading, error } = useMutation<typeof form, Technician>('post', '/vendor/technicians');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = await mutate(form);
    if (result) { setForm({ name: '', email: '', phone: '' }); onCreated(); }
  };

  return (
    <Modal open={open} onClose={onClose} title="Add Technician" footer={
      <><Button variant="secondary" onClick={onClose}>Cancel</Button>
      <Button loading={loading} onClick={() => (document.getElementById('vtech-form') as HTMLFormElement)?.requestSubmit()}>Create</Button></>
    }>
      <form id="vtech-form" onSubmit={handleSubmit} className="space-y-4">
        {error && <div className="p-3 rounded-button bg-error-muted border border-error/30 text-error text-sm">{error}</div>}
        <Input label="Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <div className="grid grid-cols-2 gap-4">
          <Input label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <Input label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </div>
      </form>
    </Modal>
  );
}
