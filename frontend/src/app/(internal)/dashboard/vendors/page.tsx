'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Search } from 'lucide-react';
import { PageHeader } from '@/components/layout';
import { Button, Input, DataTable, Badge, Pagination, Modal } from '@/components/ui';
import { usePaginatedApi, useMutation } from '@/lib/hooks/use-api';
import { useHasPermission } from '@/lib/hooks/use-session';
import type { Vendor } from '@/types';

export default function VendorsPage() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const canCreate = useHasPermission('vendors.create');

  const {
    data: vendors,
    loading,
    page,
    totalPages,
    total,
    limit,
    setPage,
    updateFilters,
    refetch,
  } = usePaginatedApi<Vendor>('/vendors', { sort_by: 'name', sort_order: 'asc' });

  const columns = [
    {
      key: 'name',
      header: 'Vendor Name',
      render: (row: Vendor) => <span className="text-[13px] font-medium" style={{ color: 'var(--ink-primary)' }}>{row.name}</span>,
    },
    {
      key: 'contact_name',
      header: 'Contact',
      render: (row: Vendor) => (
        <div>
          <p className="text-[13px]" style={{ color: 'var(--ink-secondary)' }}>{row.contact_name ?? '—'}</p>
          <p className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>{row.contact_email}</p>
        </div>
      ),
    },
    {
      key: 'region',
      header: 'Region',
      render: (row: Vendor) => <span className="text-[13px]" style={{ color: 'var(--ink-tertiary)' }}>{row.region ?? '—'}</span>,
    },
    {
      key: 'is_active',
      header: 'Status',
      render: (row: Vendor) => (
        <Badge variant={row.is_active ? 'success' : 'error'}>
          {row.is_active ? 'Active' : 'Inactive'}
        </Badge>
      ),
    },
    {
      key: 'created_at',
      header: 'Added',
      render: (row: Vendor) => (
        <span className="text-[12px]" style={{ color: 'var(--ink-muted)' }}>{new Date(row.created_at).toLocaleDateString()}</span>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Vendors"
        description={`${total} registered vendors`}
        action={canCreate ? (
          <Button onClick={() => setShowCreate(true)}>
            <Plus className="w-4 h-4" /> Add Vendor
          </Button>
        ) : undefined}
      />

      <div className="flex items-center gap-2 px-6 py-3" style={{ borderBottom: '1px solid var(--border-subtle)' }}>
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5" style={{ color: 'var(--ink-muted)' }} />
          <input
            type="text"
            placeholder="Search vendors…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              updateFilters({ search: e.target.value || undefined });
            }}
            className="input-base w-full pl-8 h-[30px] text-[12px]"
          />
        </div>
      </div>

      <div className="px-6 py-4">
      <DataTable
        columns={columns}
        data={vendors}
        keyField="id"
        loading={loading}
        onRowClick={(row) => router.push(`/dashboard/vendors/${row.id}`)}
        emptyMessage="No vendors found"
      />

      <div className="mt-3">
      <Pagination page={page} totalPages={totalPages} total={total} limit={limit} onPageChange={setPage} />
      </div>
      </div>

      <CreateVendorModal open={showCreate} onClose={() => setShowCreate(false)} onCreated={() => { setShowCreate(false); refetch(); }} />
    </div>
  );
}

function CreateVendorModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const [form, setForm] = useState({ name: '', contact_name: '', contact_email: '', contact_phone: '', region: '' });
  const { mutate, loading, error } = useMutation<typeof form, Vendor>('post', '/vendors');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = await mutate(form);
    if (result) {
      setForm({ name: '', contact_name: '', contact_email: '', contact_phone: '', region: '' });
      onCreated();
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Add Vendor" footer={
      <><Button variant="secondary" onClick={onClose}>Cancel</Button>
      <Button loading={loading} onClick={() => (document.getElementById('create-vendor-form') as HTMLFormElement)?.requestSubmit()}>Create</Button></>
    }>
      <form id="create-vendor-form" onSubmit={handleSubmit} className="space-y-4">
        {error && <div className="p-3 rounded-button bg-error-muted border border-error/30 text-error text-sm">{error}</div>}
        <Input label="Vendor Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <div className="grid grid-cols-2 gap-4">
          <Input label="Contact Name" value={form.contact_name} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} />
          <Input label="Contact Email" type="email" value={form.contact_email} onChange={(e) => setForm({ ...form, contact_email: e.target.value })} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Input label="Phone" value={form.contact_phone} onChange={(e) => setForm({ ...form, contact_phone: e.target.value })} />
          <Input label="Region" value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })} />
        </div>
      </form>
    </Modal>
  );
}
