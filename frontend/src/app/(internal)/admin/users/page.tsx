'use client';

import { useState } from 'react';
import { Search, Plus, Shield } from 'lucide-react';
import { PageHeader } from '@/components/layout';
import { Button, DataTable, Badge, Pagination, Modal, Input, Select } from '@/components/ui';
import { usePaginatedApi, useMutation, useApi } from '@/lib/hooks/use-api';

interface User {
  id: string;
  email: string;
  name: string;
  user_type: string;
  is_active: boolean;
  roles: string[];
  created_at: string;
  last_login_at?: string;
}

export default function UsersPage() {
  const [search, setSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState<User | null>(null);

  const {
    data: users,
    loading,
    page,
    totalPages,
    total,
    limit,
    setPage,
    updateFilters,
    refetch,
  } = usePaginatedApi<User>('/users', { sort_by: 'created_at', sort_order: 'desc' });

  const columns = [
    {
      key: 'name',
      header: 'Name',
      render: (row: User) => (
        <div>
          <p className="text-sm font-medium text-gray-100">{row.name}</p>
          <p className="text-xs text-gray-500">{row.email}</p>
        </div>
      ),
    },
    {
      key: 'user_type',
      header: 'Type',
      render: (row: User) => (
        <Badge variant={row.user_type === 'internal' ? 'info' : row.user_type === 'vendor' ? 'warning' : 'default'}>
          {row.user_type}
        </Badge>
      ),
    },
    {
      key: 'roles',
      header: 'Roles',
      render: (row: User) => (
        <div className="flex flex-wrap gap-1">
          {row.roles.map((r) => (
            <Badge key={r} variant="default">{r}</Badge>
          ))}
        </div>
      ),
    },
    {
      key: 'is_active',
      header: 'Status',
      render: (row: User) => (
        <Badge variant={row.is_active ? 'success' : 'error'}>
          {row.is_active ? 'Active' : 'Inactive'}
        </Badge>
      ),
    },
    {
      key: 'last_login_at',
      header: 'Last Login',
      render: (row: User) => (
        <span className="text-xs text-gray-500">
          {row.last_login_at ? new Date(row.last_login_at).toLocaleString() : 'Never'}
        </span>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Users"
        description={`${total} user accounts`}
        breadcrumbs={[{ label: 'Admin', href: '/admin' }, { label: 'Users' }]}
      />

      <div className="flex items-center gap-3 mb-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
          <input
            type="text"
            placeholder="Search by name or email..."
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
        data={users}
        keyField="id"
        loading={loading}
        onRowClick={(row) => setSelectedUser(row as unknown as User)}
        emptyMessage="No users found"
      />

      <Pagination page={page} totalPages={totalPages} total={total} limit={limit} onPageChange={setPage} />

      {selectedUser && (
        <UserRoleModal
          user={selectedUser}
          onClose={() => setSelectedUser(null)}
          onUpdated={() => {
            setSelectedUser(null);
            refetch();
          }}
        />
      )}
    </div>
  );
}

function UserRoleModal({
  user,
  onClose,
  onUpdated,
}: {
  user: User;
  onClose: () => void;
  onUpdated: () => void;
}) {
  const { data: allRoles } = useApi<Array<{ id: string; name: string }>>('/rbac/roles');
  const [selectedRoles, setSelectedRoles] = useState<Set<string>>(new Set(user.roles));
  const { mutate, loading } = useMutation('put', `/users/${user.id}/roles`);

  const handleSave = async () => {
    await mutate({ roles: Array.from(selectedRoles) });
    onUpdated();
  };

  const toggle = (role: string) => {
    setSelectedRoles((prev) => {
      const next = new Set(prev);
      if (next.has(role)) next.delete(role);
      else next.add(role);
      return next;
    });
  };

  return (
    <Modal open={true} onClose={onClose} title={`Manage Roles — ${user.name}`} footer={
      <><Button variant="secondary" onClick={onClose}>Cancel</Button>
      <Button loading={loading} onClick={handleSave}><Shield className="w-4 h-4" /> Save Roles</Button></>
    }>
      <div className="space-y-4">
        <div className="text-sm text-gray-400">
          <p>Email: {user.email}</p>
          <p>Type: {user.user_type}</p>
        </div>

        <div className="space-y-2">
          <h4 className="text-sm font-semibold text-gray-300">Assigned Roles</h4>
          {(allRoles ?? []).map((role) => (
            <label key={role.id} className="flex items-center gap-2 p-2 rounded hover:bg-bg-elevated cursor-pointer">
              <input
                type="checkbox"
                checked={selectedRoles.has(role.name)}
                onChange={() => toggle(role.name)}
                className="rounded border-bg-border bg-bg-secondary text-motive-blue focus:ring-motive-blue"
              />
              <span className="text-sm text-gray-200">{role.name}</span>
            </label>
          ))}
        </div>
      </div>
    </Modal>
  );
}
