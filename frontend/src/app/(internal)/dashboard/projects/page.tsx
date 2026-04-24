'use client';

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Search } from 'lucide-react';
import { PageHeader } from '@/components/layout';
import { Button, Input, Select, DataTable, StatusBadge, Pagination, Modal } from '@/components/ui';
import { usePaginatedApi, useMutation } from '@/lib/hooks/use-api';
import type { Project } from '@/types';

const STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'draft', label: 'Draft' },
  { value: 'active', label: 'Active' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'on_hold', label: 'On Hold' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];

export default function ProjectsPage() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  const {
    data: projects,
    loading,
    page,
    totalPages,
    total,
    limit,
    setPage,
    filters,
    updateFilters,
    refetch,
  } = usePaginatedApi<Project>('/projects', { sort_by: 'created_at' });

  const columns = useMemo(() => [
    {
      key: 'name',
      header: 'Project Name',
      sortable: true,
      render: (row: Project) => (
        <div>
          <p className="text-[13px] font-medium text-[#F4F4F5]">{row.name}</p>
          {row.sf_opportunity_id && (
            <p className="mono text-[11px] text-[#52525B] mt-0.5">SF: {row.sf_opportunity_id}</p>
          )}
        </div>
      ),
    },
    {
      key: 'customer_name',
      header: 'Customer',
      render: (row: Project) => (
        <span className="text-[13px] text-[#A1A1AA]">{row.customer_name ?? '—'}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row: Project) => <StatusBadge status={row.status} />,
    },
    {
      key: 'progress',
      header: 'Progress',
      render: (row: Project) => {
        const pct = row.total_tasks > 0
          ? Math.round((row.completed_tasks / row.total_tasks) * 100)
          : 0;
        return (
          <div className="flex items-center gap-2.5">
            <div className="progress-bar w-20">
              <div className="progress-bar-fill bg-[#3B82F6]" style={{ width: `${pct}%` }} />
            </div>
            <span className="text-[12px] text-[#71717A] tabular-nums">{pct}%</span>
          </div>
        );
      },
    },
    {
      key: 'vehicles',
      header: 'Vehicles',
      render: (row: Project) => (
        <span className="text-[13px] text-[#A1A1AA] tabular-nums">
          {row.completed_vehicles}/{row.total_vehicles}
        </span>
      ),
    },
    {
      key: 'target_completion_date',
      header: 'Target Date',
      render: (row: Project) => (
        <span className="text-[12px] text-[#71717A]">
          {row.target_completion_date
            ? new Date(row.target_completion_date).toLocaleDateString()
            : '—'}
        </span>
      ),
    },
  ], []);

  return (
    <div>
      <PageHeader
        title="Projects"
        description={`${total} total projects`}
        action={
          <Button onClick={() => setShowCreate(true)}>
            <Plus className="w-4 h-4" />
            New Project
          </Button>
        }
      />

      {/* Filters */}
      <div className="flex items-center gap-2 px-6 py-3 border-b border-[#1F1F24]">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#52525B]" />
          <input
            type="text"
            placeholder="Search projects…"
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
      </div>

      <div className="px-6 py-4">
      <DataTable
        columns={columns}
        data={projects}
        keyField="id"
        loading={loading}
        onRowClick={(row) => router.push(`/dashboard/projects/${row.id}`)}
        emptyMessage="No projects found"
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

      {/* Create Project Modal */}
      <CreateProjectModal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        onCreated={() => {
          setShowCreate(false);
          refetch();
        }}
      />
    </div>
  );
}

function CreateProjectModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [form, setForm] = useState({
    name: '',
    customer_id: '',
    start_date: '',
    target_completion_date: '',
    notes: '',
  });

  const { mutate, loading, error } = useMutation<typeof form, Project>('post', '/projects');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = await mutate(form);
    if (result) {
      setForm({ name: '', customer_id: '', start_date: '', target_completion_date: '', notes: '' });
      onCreated();
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create Project"
      description="Create a new installation project"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button loading={loading} onClick={() => (document.getElementById('create-project-form') as HTMLFormElement)?.requestSubmit()}>
            Create Project
          </Button>
        </>
      }
    >
      <form id="create-project-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-[6px] bg-[#EF4444]/10 border border-[#EF4444]/25 text-[#EF4444] text-[12px]">
            {error}
          </div>
        )}
        <Input
          label="Project Name"
          required
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
        <Input
          label="Customer ID"
          required
          value={form.customer_id}
          onChange={(e) => setForm({ ...form, customer_id: e.target.value })}
          placeholder="UUID of the customer"
        />
        <div className="grid grid-cols-2 gap-4">
          <Input
            label="Start Date"
            type="date"
            value={form.start_date}
            onChange={(e) => setForm({ ...form, start_date: e.target.value })}
          />
          <Input
            label="Target Completion"
            type="date"
            value={form.target_completion_date}
            onChange={(e) => setForm({ ...form, target_completion_date: e.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <label className="block text-[12px] font-medium text-[#A1A1AA]">Notes</label>
          <textarea
            className="input-base w-full h-20 resize-none"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
        </div>
      </form>
    </Modal>
  );
}
