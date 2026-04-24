'use client';

import { useState, useEffect } from 'react';
import { Plus, Save, X } from 'lucide-react';
import { PageHeader } from '@/components/layout';
import { Card, CardHeader, Button, Badge, Modal, Input } from '@/components/ui';
import { useApi, useMutation } from '@/lib/hooks/use-api';

interface Role {
  id: string;
  name: string;
  description: string;
  is_system: boolean;
  permissions: string[];
}

interface Permission {
  id: string;
  name: string;
  module: string;
  description: string;
}

export default function RBACPage() {
  const { data: roles, refetch: refetchRoles } = useApi<Role[]>('/rbac/roles');
  const { data: permissions } = useApi<Permission[]>('/rbac/permissions');
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [showCreateRole, setShowCreateRole] = useState(false);

  // Group permissions by module
  const permissionsByModule = (permissions ?? []).reduce<Record<string, Permission[]>>((acc, p) => {
    (acc[p.module] ??= []).push(p);
    return acc;
  }, {});

  return (
    <div>
      <PageHeader
        title="Roles & Permissions"
        description="Manage RBAC configuration"
        breadcrumbs={[{ label: 'Admin', href: '/admin' }, { label: 'RBAC' }]}
        action={
          <Button onClick={() => setShowCreateRole(true)}>
            <Plus className="w-4 h-4" /> Create Role
          </Button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Roles List */}
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3">Roles</h3>
          {(roles ?? []).map((role) => (
            <button
              key={role.id}
              onClick={() => setSelectedRole(role)}
              className={`w-full text-left p-3 rounded-button transition-colors ${
                selectedRole?.id === role.id
                  ? 'bg-motive-blue/10 border border-motive-blue/30'
                  : 'bg-bg-card hover:bg-bg-elevated border border-bg-border'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-100">{role.name}</span>
                {role.is_system && <Badge variant="info">System</Badge>}
              </div>
              <p className="text-xs text-gray-500 mt-0.5">{role.description}</p>
              <p className="text-xs text-gray-600 mt-1">{role.permissions.length} permissions</p>
            </button>
          ))}
        </div>

        {/* Permission Editor */}
        <div className="lg:col-span-2">
          {selectedRole ? (
            <RolePermissionEditor
              role={selectedRole}
              permissionsByModule={permissionsByModule}
              onSaved={() => refetchRoles()}
            />
          ) : (
            <Card className="flex items-center justify-center py-16">
              <p className="text-gray-500">Select a role to edit its permissions</p>
            </Card>
          )}
        </div>
      </div>

      <CreateRoleModal
        open={showCreateRole}
        onClose={() => setShowCreateRole(false)}
        onCreated={() => {
          setShowCreateRole(false);
          refetchRoles();
        }}
      />
    </div>
  );
}

function RolePermissionEditor({
  role,
  permissionsByModule,
  onSaved,
}: {
  role: Role;
  permissionsByModule: Record<string, { id: string; name: string; description: string }[]>;
  onSaved: () => void;
}) {
  const [selected, setSelected] = useState<Set<string>>(new Set(role.permissions));
  const [hasChanges, setHasChanges] = useState(false);
  const { mutate: savePermissions, loading } = useMutation('put', `/rbac/roles/${role.id}/permissions`);

  useEffect(() => {
    setSelected(new Set(role.permissions));
    setHasChanges(false);
  }, [role]);

  const toggle = (permName: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(permName)) next.delete(permName);
      else next.add(permName);
      return next;
    });
    setHasChanges(true);
  };

  const toggleModule = (module: string, perms: { name: string }[]) => {
    setSelected((prev) => {
      const next = new Set(prev);
      const allSelected = perms.every((p) => next.has(p.name));
      perms.forEach((p) => {
        if (allSelected) next.delete(p.name);
        else next.add(p.name);
      });
      return next;
    });
    setHasChanges(true);
  };

  const handleSave = async () => {
    await savePermissions({ permissions: Array.from(selected) });
    setHasChanges(false);
    onSaved();
  };

  return (
    <Card>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-lg font-semibold text-gray-100">{role.name}</h3>
          <p className="text-sm text-gray-400">{role.description}</p>
        </div>
        {hasChanges && (
          <Button onClick={handleSave} loading={loading}>
            <Save className="w-4 h-4" /> Save Changes
          </Button>
        )}
      </div>

      <div className="space-y-6">
        {Object.entries(permissionsByModule).map(([module, perms]) => {
          const allSelected = perms.every((p) => selected.has(p.name));
          const someSelected = perms.some((p) => selected.has(p.name));

          return (
            <div key={module}>
              <div className="flex items-center gap-2 mb-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = someSelected && !allSelected;
                    }}
                    onChange={() => toggleModule(module, perms)}
                    className="rounded border-bg-border bg-bg-secondary text-motive-blue focus:ring-motive-blue"
                  />
                  <span className="text-sm font-semibold text-gray-300 uppercase tracking-wider">
                    {module}
                  </span>
                </label>
                <span className="text-xs text-gray-500">
                  ({perms.filter((p) => selected.has(p.name)).length}/{perms.length})
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-1 ml-6">
                {perms.map((perm) => (
                  <label
                    key={perm.id}
                    className="flex items-center gap-2 py-1.5 px-2 rounded hover:bg-bg-elevated cursor-pointer transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={selected.has(perm.name)}
                      onChange={() => toggle(perm.name)}
                      className="rounded border-bg-border bg-bg-secondary text-motive-blue focus:ring-motive-blue"
                    />
                    <div>
                      <span className="text-sm text-gray-200">{perm.name}</span>
                      {perm.description && (
                        <span className="text-xs text-gray-500 ml-1">— {perm.description}</span>
                      )}
                    </div>
                  </label>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function CreateRoleModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const [form, setForm] = useState({ name: '', description: '' });
  const { mutate, loading, error } = useMutation('post', '/rbac/roles');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = await mutate(form);
    if (result) {
      setForm({ name: '', description: '' });
      onCreated();
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Create Role" footer={
      <><Button variant="secondary" onClick={onClose}>Cancel</Button>
      <Button loading={loading} onClick={() => (document.getElementById('role-form') as HTMLFormElement)?.requestSubmit()}>Create</Button></>
    }>
      <form id="role-form" onSubmit={handleSubmit} className="space-y-4">
        {error && <div className="p-3 rounded-button bg-error-muted border border-error/30 text-error text-sm">{error}</div>}
        <Input label="Role Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. regional_manager" />
        <Input label="Description" required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
      </form>
    </Modal>
  );
}
