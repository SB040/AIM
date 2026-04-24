'use client';

import { useState, useMemo, Fragment, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Truck,
  ClipboardCheck,
  Building2,
  Upload,
  Play,
  Pause,
  Plus,
  FileText,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  DollarSign,
  UserPlus,
  Filter,
  X,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import { PageHeader } from '@/components/layout';
import { Card, Button, StatusBadge, Badge, Modal, Input, Select } from '@/components/ui';
import { useApi, useMutation } from '@/lib/hooks/use-api';
import { formatCents } from '@/lib/auth/helpers';
import type { Project, Vehicle, Task, AuditLog, Vendor, VendorPricing, Technician } from '@/types';

const INTERNAL_VENDOR_NAME = 'Motive Internal Installations';

type TabKey = 'tasks' | 'vendors' | 'timeline' | 'billing';

export default function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabKey>('tasks');
  const [showUpload, setShowUpload] = useState(false);
  const [showAddTask, setShowAddTask] = useState(false);
  const [showGeneratePO, setShowGeneratePO] = useState(false);

  const { data: project, loading, refetch } = useApi<Project>(`/projects/${id}`);
  const { data: vehicles } = useApi<Vehicle[]>(`/projects/${id}/vehicles`);
  const { data: tasks, refetch: refetchTasks } = useApi<Task[]>(`/projects/${id}/tasks`);

  const { mutate: updateStatus, loading: statusLoading } = useMutation<{ status: string }, Project>(
    'patch', `/projects/${id}/status`,
  );

  if (loading || !project) {
    return (
      <div>
        <PageHeader title="Loading..." />
        <Card className="animate-pulse"><div className="h-48" /></Card>
      </div>
    );
  }

  const pct = project.total_tasks > 0
    ? Math.round((project.completed_tasks / project.total_tasks) * 100)
    : 0;

  const noShowCount = (tasks ?? []).filter((t) => t.status === 'no_show').length;

  const tabs: { key: TabKey; label: string; count?: number }[] = [
    { key: 'tasks', label: 'Tasks', count: project.total_tasks },
    { key: 'vendors', label: 'Vendor Assignments' },
    { key: 'timeline', label: 'Recent Activity' },
    { key: 'billing', label: 'Billing & POs' },
  ];

  const handleStatusChange = async (status: string) => {
    await updateStatus({ status });
    refetch();
  };

  return (
    <div>
      <PageHeader
        title={project.name}
        description={project.customer_name ? `Customer: ${project.customer_name}` : undefined}
        breadcrumbs={[
          { label: 'Projects', href: '/dashboard/projects' },
          { label: project.name },
        ]}
        action={
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => router.back()}>
              <ArrowLeft className="w-4 h-4" /> Back
            </Button>
            {project.status === 'draft' && (
              <Button size="sm" onClick={() => handleStatusChange('active')} loading={statusLoading}>
                <Play className="w-4 h-4" /> Activate
              </Button>
            )}
            {(project.status === 'active' || project.status === 'in_progress') && (
              <Button variant="secondary" size="sm" onClick={() => handleStatusChange('on_hold')}>
                <Pause className="w-4 h-4" /> Hold
              </Button>
            )}
          </div>
        }
      />

      {/* ─── Project Summary ─── */}
      <div className="px-6 py-4" style={{ borderBottom: '1px solid var(--border-subtle)', background: 'var(--surface-panel)' }}>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <SummaryCell label="Status">
            <div className="mt-1.5"><StatusBadge status={project.status} /></div>
          </SummaryCell>
          <SummaryCell label="Progress">
            <div className="flex items-center gap-2 mt-1.5">
              <div className="progress-bar flex-1 !h-1.5">
                <div className="progress-bar-fill bg-[#3B82F6]" style={{ width: `${pct}%` }} />
              </div>
              <span className="text-[14px] font-semibold tabular-nums" style={{ color: 'var(--ink-primary)' }}>{pct}%</span>
            </div>
          </SummaryCell>
          <SummaryCell label="Vehicles">
            <p className="text-[20px] font-semibold leading-tight mt-1 tabular-nums" style={{ color: 'var(--ink-primary)' }}>
              {project.completed_vehicles}<span className="text-[14px]" style={{ color: 'var(--ink-muted)' }}>/{project.total_vehicles}</span>
            </p>
          </SummaryCell>
          <SummaryCell label="Tasks">
            <p className="text-[20px] font-semibold leading-tight mt-1 tabular-nums" style={{ color: 'var(--ink-primary)' }}>
              {project.completed_tasks}<span className="text-[14px]" style={{ color: 'var(--ink-muted)' }}>/{project.total_tasks}</span>
            </p>
          </SummaryCell>
          <SummaryCell label="No Shows" labelColor={noShowCount > 0 ? '#F87171' : undefined}>
            <p className={`text-[20px] font-semibold leading-tight mt-1 tabular-nums`}
              style={{ color: noShowCount > 0 ? '#F87171' : 'var(--ink-primary)' }}>
              {noShowCount}
            </p>
          </SummaryCell>
          <SummaryCell label="Target Date">
            <p className="text-[13px] font-semibold leading-tight mt-1.5" style={{ color: 'var(--ink-primary)' }}>
              {project.target_completion_date
                ? new Date(project.target_completion_date).toLocaleDateString()
                : '—'}
            </p>
          </SummaryCell>
        </div>
      </div>

      {/* ─── Tabs ─── */}
      <div className="px-6" style={{ borderBottom: '1px solid var(--border-subtle)' }}>
        <div className="tabs-root" style={{ borderBottom: 'none' }}>
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`tab-item ${activeTab === tab.key ? 'active' : ''}`}
            >
              {tab.label}
              {tab.count !== undefined && (
                <span className="tab-count">{tab.count}</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* ─── Tab Content ─── */}
      <div className="page-content">
      {activeTab === 'tasks' && (
        <TasksTab
          tasks={tasks ?? []}
          projectId={id}
          onUpload={() => setShowUpload(true)}
          onAddTask={() => setShowAddTask(true)}
          onRefresh={refetchTasks}
        />
      )}
      {activeTab === 'vendors' && <VendorsTab projectId={id} tasks={tasks ?? []} />}
      {activeTab === 'timeline' && <TimelineTab projectId={id} tasks={tasks ?? []} />}
      {activeTab === 'billing' && <BillingTab projectId={id} onGeneratePO={() => setShowGeneratePO(true)} />}
      </div>

      {/* ─── Modals ─── */}
      <UploadVehiclesModal
        open={showUpload}
        onClose={() => setShowUpload(false)}
        projectId={id}
        onUploaded={() => { setShowUpload(false); refetch(); }}
      />
      <AddTaskModal
        open={showAddTask}
        onClose={() => setShowAddTask(false)}
        vehicles={vehicles ?? []}
        onCreated={() => { setShowAddTask(false); refetch(); }}
      />
      <GeneratePOModal
        open={showGeneratePO}
        onClose={() => setShowGeneratePO(false)}
        projectId={id}
        projectName={project.name}
        tasks={tasks ?? []}
      />
    </div>
  );
}

const NO_SHOW_REASON_LABELS: Record<string, string> = {
  vehicle_not_at_location: 'Vehicle not at location',
  no_site_access: 'Gate locked / no site access',
  driver_refused: 'Driver refused installation',
  incorrect_address: 'Incorrect address provided',
  vehicle_not_accessible: 'Vehicle not accessible / in use',
  technician_could_not_reach: 'Technician unable to reach site',
  other: 'Other',
};

// ─── Status Filter Pills ────────────────────────────────────────
const STATUS_PILLS: { value: string; label: string; color: string }[] = [
  { value: '', label: 'All', color: 'bg-[#1E1E23] text-[#A1A1AA] border-[#2A2A31]' },
  { value: 'pending', label: 'Pending', color: 'bg-[#F59E0B]/10 text-[#F59E0B] border-[#F59E0B]/25' },
  { value: 'assigned', label: 'Assigned', color: 'bg-[#3B82F6]/10 text-[#3B82F6] border-[#3B82F6]/25' },
  { value: 'scheduled', label: 'Scheduled', color: 'bg-[#00B4FF]/10 text-[#00B4FF] border-[#00B4FF]/25' },
  { value: 'in_progress', label: 'In Progress', color: 'bg-[#F59E0B]/10 text-[#F59E0B] border-[#F59E0B]/25' },
  { value: 'completed', label: 'Completed', color: 'bg-[#10B981]/10 text-[#10B981] border-[#10B981]/25' },
  { value: 'failed', label: 'Failed', color: 'bg-[#EF4444]/10 text-[#EF4444] border-[#EF4444]/25' },
  { value: 'no_show', label: 'No Show', color: 'bg-[#F59E0B]/10 text-[#F59E0B] border-[#F59E0B]/25' },
];

// ─── Summary Cell (borderless stat) ────────────────────────────────────
function SummaryCell({ label, labelColor, children }: {
  label: string;
  labelColor?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="px-3 py-2">
      <p className="text-[10px] font-semibold uppercase tracking-wider"
        style={{ color: labelColor ?? 'var(--ink-muted)' }}>
        {label}
      </p>
      {children}
    </div>
  );
}

// ─── Tasks Tab (vehicle-grouped with expandable child tasks) ─────────────
function TasksTab({
  tasks,
  projectId,
  onUpload,
  onAddTask,
  onRefresh,
}: {
  tasks: Task[];
  projectId: string;
  onUpload: () => void;
  onAddTask: () => void;
  onRefresh: () => void;
}) {
  const [expandedVehicles, setExpandedVehicles] = useState<Set<string>>(new Set());
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [showBulkAssign, setShowBulkAssign] = useState(false);
  const [showAssignSingle, setShowAssignSingle] = useState<Task | null>(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [vendorFilter, setVendorFilter] = useState('');
  const [deviceFilter, setDeviceFilter] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const vendorNames = useMemo(() => [...new Set(tasks.map((t) => t.vendor_name).filter(Boolean))] as string[], [tasks]);
  const deviceTypes = useMemo(() => [...new Set(tasks.map((t) => t.device_type_code))], [tasks]);

  const filtered = useMemo(() => {
    let result = tasks;
    if (statusFilter) result = result.filter((t) => t.status === statusFilter);
    if (vendorFilter) result = result.filter((t) => t.vendor_name === vendorFilter);
    if (deviceFilter) result = result.filter((t) => t.device_type_code === deviceFilter);
    return result;
  }, [tasks, statusFilter, vendorFilter, deviceFilter]);

  // Group filtered tasks by vehicle
  const vehicleGroups = useMemo(() => {
    const groups: Record<string, { vehicleId: string; vin: string; vehicle: string; tasks: Task[] }> = {};
    filtered.forEach((t) => {
      if (!groups[t.vehicle_id]) {
        groups[t.vehicle_id] = {
          vehicleId: t.vehicle_id,
          vin: t.vehicle_vin ?? '',
          vehicle: [t.vehicle_year, t.vehicle_make, t.vehicle_model].filter(Boolean).join(' ') || '—',
          tasks: [],
        };
      }
      groups[t.vehicle_id].tasks.push(t);
    });
    return Object.values(groups);
  }, [filtered]);

  const activeFilterCount = [vendorFilter, deviceFilter].filter(Boolean).length;
  const clearFilters = () => { setVendorFilter(''); setDeviceFilter(''); };

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { '': tasks.length };
    tasks.forEach((t) => { counts[t.status] = (counts[t.status] ?? 0) + 1; });
    return counts;
  }, [tasks]);

  // pending/assigned/failed/no_show tasks can be (re-)assigned
  const isAssignable = useCallback((t: Task) => t.status === 'pending' || t.status === 'assigned' || t.status === 'failed' || t.status === 'no_show', []);

  const getVinStatus = (tasks: Task[]): string => {
    if (tasks.length === 0) return 'pending';
    if (tasks.every((t) => t.status === 'completed')) return 'completed';
    if (tasks.some((t) => t.status === 'pending')) return 'requires_attention';
    return 'in_progress';
  };

  const toggleVehicle = useCallback((vehicleId: string) => {
    setExpandedVehicles((prev) => {
      const next = new Set(prev);
      next.has(vehicleId) ? next.delete(vehicleId) : next.add(vehicleId);
      return next;
    });
  }, []);

  const toggleTask = useCallback((taskId: string) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      next.has(taskId) ? next.delete(taskId) : next.add(taskId);
      return next;
    });
  }, []);

  const toggleVehicleTasks = useCallback((vTasks: Task[]) => {
    const assignable = vTasks.filter(isAssignable);
    if (assignable.length === 0) return;
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      const allSelected = assignable.every((t) => next.has(t.id));
      assignable.forEach((t) => (allSelected ? next.delete(t.id) : next.add(t.id)));
      return next;
    });
  }, [isAssignable]);

  const expandAll = () => setExpandedVehicles(new Set(vehicleGroups.map((g) => g.vehicleId)));
  const collapseAll = () => setExpandedVehicles(new Set());

  return (
    <div>
      {/* Status pill filter bar */}
      <div className="flex flex-wrap items-center gap-1.5 mb-3">
        {STATUS_PILLS.map((pill) => {
          const count = statusCounts[pill.value] ?? 0;
          const isActive = statusFilter === pill.value;
          return (
            <button
              key={pill.value}
              onClick={() => setStatusFilter(pill.value)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                isActive
                  ? `${pill.color} border-current ring-1 ring-current/20`
                  : 'bg-bg-card border-bg-border text-gray-500 hover:text-gray-300 hover:bg-bg-elevated'
              }`}
            >
              {pill.label}
              <span className={`ml-1.5 ${isActive ? 'opacity-90' : 'opacity-50'}`}>{count}</span>
            </button>
          );
        })}
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <button
          onClick={() => setShowFilters(!showFilters)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-button text-xs font-medium border transition-colors ${
            showFilters || activeFilterCount > 0
              ? 'bg-blue-500/15 border-blue-500/30 text-blue-400'
              : 'bg-bg-card border-bg-border text-gray-400 hover:text-gray-200'
          }`}
        >
          <Filter className="w-3.5 h-3.5" />
          Filters
          {activeFilterCount > 0 && (
            <span className="bg-blue-500 text-white text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
              {activeFilterCount}
            </span>
          )}
        </button>

        {activeFilterCount > 0 && (
          <button onClick={clearFilters} className="text-xs text-gray-500 hover:text-gray-300 flex items-center gap-1">
            <X className="w-3 h-3" /> Clear filters
          </button>
        )}

        <button
          onClick={expandedVehicles.size > 0 ? collapseAll : expandAll}
          className="text-xs text-gray-500 hover:text-gray-300 px-2 py-1"
        >
          {expandedVehicles.size > 0 ? 'Collapse All' : 'Expand All'}
        </button>

        {selectedKeys.size > 0 && (
          <Button size="sm" onClick={() => setShowBulkAssign(true)}>
            <UserPlus className="w-3.5 h-3.5" /> Bulk Assign ({selectedKeys.size})
          </Button>
        )}

        <div className="ml-auto flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={onAddTask}>
            <Plus className="w-3.5 h-3.5" /> Add Task
          </Button>
          <Button size="sm" onClick={onUpload}>
            <Upload className="w-3.5 h-3.5" /> Upload CSV
          </Button>
        </div>
      </div>

      {/* Filter panel */}
      {showFilters && (
        <div className="flex flex-wrap items-center gap-3 mb-4 p-3 bg-bg-card rounded-card border border-bg-border">
          <Select
            options={[{ value: '', label: 'All Vendors' }, ...vendorNames.map((v) => ({ value: v, label: v }))]}
            value={vendorFilter}
            onChange={(e) => setVendorFilter(e.target.value)}
            className="w-44"
          />
          <Select
            options={[{ value: '', label: 'All Devices' }, ...deviceTypes.map((d) => ({ value: d, label: d }))]}
            value={deviceFilter}
            onChange={(e) => setDeviceFilter(e.target.value)}
            className="w-36"
          />
          <span className="text-xs text-gray-500">
            {filtered.length} of {tasks.length} tasks across {vehicleGroups.length} vehicles
          </span>
        </div>
      )}

      {/* Vehicle-grouped table */}
      <div className="rounded-card border border-bg-border overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="bg-bg-elevated border-b border-bg-border">
              <th className="w-10 px-2 py-2.5" />
              <th className="w-10 px-2 py-2.5 text-center">
                {(() => {
                  const allAssignable = filtered.filter(isAssignable);
                  if (allAssignable.length === 0) return <input type="checkbox" disabled className="rounded border-gray-700 bg-bg-elevated opacity-30 cursor-not-allowed" />;
                  const allChecked = allAssignable.every((t) => selectedKeys.has(t.id));
                  const someChecked = allAssignable.some((t) => selectedKeys.has(t.id));
                  return (
                    <input
                      type="checkbox"
                      checked={allChecked}
                      ref={(el) => { if (el) el.indeterminate = someChecked && !allChecked; }}
                      onChange={() => {
                        setSelectedKeys((prev) => {
                          const next = new Set(prev);
                          if (allChecked) { allAssignable.forEach((t) => next.delete(t.id)); }
                          else { allAssignable.forEach((t) => next.add(t.id)); }
                          return next;
                        });
                      }}
                      className="rounded border-gray-600 bg-bg-elevated text-blue-500 focus:ring-blue-500/30"
                      title={`Select all ${allAssignable.length} assignable tasks`}
                    />
                  );
                })()}
              </th>
              <th className="px-3 py-2.5 text-left text-[11px] font-medium text-gray-500 uppercase tracking-wider">VIN</th>
              <th className="px-3 py-2.5 text-left text-[11px] font-medium text-gray-500 uppercase tracking-wider">Vehicle</th>
              <th className="w-20 px-3 py-2.5 text-left text-[11px] font-medium text-gray-500 uppercase tracking-wider">Tasks</th>
              <th className="w-36 px-3 py-2.5 text-left text-[11px] font-medium text-gray-500 uppercase tracking-wider">Status</th>
              <th className="w-40 px-3 py-2.5 text-left text-[11px] font-medium text-gray-500 uppercase tracking-wider">Progress</th>
            </tr>
          </thead>
          <tbody>
            {vehicleGroups.map((group) => {
              const expanded = expandedVehicles.has(group.vehicleId);
              const assignableTasks = group.tasks.filter(isAssignable);
              const hasAssignable = assignableTasks.length > 0;
              const allSelected = hasAssignable && assignableTasks.every((t) => selectedKeys.has(t.id));
              const someSelected = assignableTasks.some((t) => selectedKeys.has(t.id));
              const completedCount = group.tasks.filter((t) => t.status === 'completed').length;

              return (
                <Fragment key={group.vehicleId}>
                  {/* ── Vehicle parent row ── */}
                  <tr
                    className={`border-b border-bg-border hover:bg-bg-elevated/50 cursor-pointer transition-colors ${expanded ? 'bg-bg-elevated/30' : ''}`}
                    onClick={() => toggleVehicle(group.vehicleId)}
                  >
                    <td className="px-2 py-3 text-center text-gray-500">
                      {expanded ? <ChevronDown className="w-4 h-4 mx-auto" /> : <ChevronRight className="w-4 h-4 mx-auto" />}
                    </td>
                    <td className="px-2 py-3 text-center" onClick={(e) => e.stopPropagation()}>
                      {hasAssignable ? (
                        <input
                          type="checkbox"
                          checked={allSelected}
                          ref={(el) => { if (el) el.indeterminate = someSelected && !allSelected; }}
                          onChange={() => toggleVehicleTasks(group.tasks)}
                          className="rounded border-gray-600 bg-bg-elevated text-blue-500 focus:ring-blue-500/30"
                        />
                      ) : (
                        <input type="checkbox" disabled className="rounded border-gray-700 bg-bg-elevated opacity-30 cursor-not-allowed" />
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <span className="font-mono text-xs text-gray-200">{group.vin}</span>
                    </td>
                    <td className="px-3 py-3">
                      <span className="text-xs text-gray-300">{group.vehicle}</span>
                    </td>
                    <td className="px-3 py-3">
                      <span className="text-xs text-gray-400 font-medium">
                        {group.tasks.length}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge status={getVinStatus(group.tasks)} />
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-bg-border rounded-full overflow-hidden max-w-[80px]">
                          <div
                            className="h-full bg-emerald-500 rounded-full transition-all"
                            style={{ width: `${group.tasks.length > 0 ? (completedCount / group.tasks.length) * 100 : 0}%` }}
                          />
                        </div>
                        <span className="text-[11px] text-gray-500 whitespace-nowrap">
                          {completedCount}/{group.tasks.length}
                        </span>
                      </div>
                    </td>
                  </tr>

                  {/* ── Child task header ── */}
                  {expanded && (
                    <tr className="bg-bg-elevated/60 border-b border-bg-border/50">
                      <td className="px-2 py-1.5" />
                      <td className="px-2 py-1.5" />
                      <td colSpan={5} className="px-3 py-1.5">
                        <div className="flex items-center gap-3">
                          <span className="text-[10px] font-medium text-gray-600 uppercase tracking-wider w-20 flex-shrink-0">Task ID</span>
                          <span className="text-[10px] font-medium text-gray-600 uppercase tracking-wider w-32 flex-shrink-0">Device / Serial</span>
                          <span className="text-[10px] font-medium text-gray-600 uppercase tracking-wider w-28 flex-shrink-0">Vendor</span>
                          <span className="text-[10px] font-medium text-gray-600 uppercase tracking-wider w-24 flex-shrink-0">Technician</span>
                          <span className="text-[10px] font-medium text-gray-600 uppercase tracking-wider w-24 flex-shrink-0">Status</span>
                          <span className="text-[10px] font-medium text-gray-600 uppercase tracking-wider w-24 flex-shrink-0">Scheduled</span>
                          <span className="text-[10px] font-medium text-gray-600 uppercase tracking-wider w-20 flex-shrink-0 ml-auto text-right" />
                        </div>
                      </td>
                    </tr>
                  )}

                  {/* ── Expanded child tasks ── */}
                  {expanded && group.tasks.map((task, idx) => (
                    <tr
                      key={task.id}
                      className={`bg-bg-primary/40 hover:bg-bg-elevated/20 transition-colors ${
                        idx < group.tasks.length - 1 ? 'border-b border-bg-border/30' : 'border-b border-bg-border'
                      }`}
                    >
                      {/* Indent spacer — aligns under expand arrow column */}
                      <td className="px-2 py-2" />

                      {/* Checkbox — aligned under parent checkbox */}
                      <td className="px-2 py-2 text-center">
                        {isAssignable(task) ? (
                          <input
                            type="checkbox"
                            checked={selectedKeys.has(task.id)}
                            onChange={() => toggleTask(task.id)}
                            className="rounded border-gray-600 bg-bg-elevated text-blue-500 focus:ring-blue-500/30"
                          />
                        ) : (
                          <input type="checkbox" disabled className="rounded border-gray-700 bg-bg-elevated opacity-30 cursor-not-allowed" />
                        )}
                      </td>

                      {/* Task details span the remaining 5 columns */}
                      <td colSpan={5} className="px-3 py-2">
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-xs text-blue-400 font-medium w-20 flex-shrink-0">
                            {task.id.toUpperCase()}
                          </span>

                          <div className="flex flex-col gap-0.5 w-32 flex-shrink-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs text-gray-300">{task.device_type_code}</span>
                              <Badge variant={task.type === 'install' ? 'info' : 'warning'} className="text-[9px]">
                                {task.type}
                              </Badge>
                            </div>
                            {task.device_serial && (
                              <span className="font-mono text-[10px] text-emerald-400 truncate">{task.device_serial}</span>
                            )}
                          </div>

                          <span className={`text-xs w-28 flex-shrink-0 truncate ${task.vendor_name ? 'text-gray-300' : 'text-yellow-500 font-medium'}`}>
                            {task.vendor_name ?? 'Unassigned'}
                          </span>

                          <span className="text-xs text-gray-400 w-24 flex-shrink-0 truncate">
                            {task.technician_name ?? '—'}
                          </span>

                          <div className="w-24 flex-shrink-0">
                            <StatusBadge status={task.status} />
                            {task.status === 'no_show' && task.no_show_reason && (
                              <div className="mt-0.5 text-[10px] text-gray-500">
                                No-Show Reason: <span className="text-gray-400">{NO_SHOW_REASON_LABELS[task.no_show_reason] ?? task.no_show_reason}</span>
                                {task.no_show_reason_details && (
                                  <div className="text-gray-500 italic">"{task.no_show_reason_details}"</div>
                                )}
                              </div>
                            )}
                          </div>

                          <span className="text-xs text-gray-400 w-24 flex-shrink-0">
                            {task.scheduled_date ? new Date(task.scheduled_date).toLocaleDateString() : '—'}
                          </span>

                          <div className="ml-auto flex-shrink-0 w-20 text-right">
                            {isAssignable(task) && (
                              <button
                                onClick={() => setShowAssignSingle(task)}
                                className={`text-[11px] whitespace-nowrap ${
                                  task.status === 'failed' || task.status === 'assigned' || task.status === 'no_show'
                                    ? 'text-orange-400 hover:text-orange-300'
                                    : 'text-blue-400 hover:text-blue-300'
                                }`}
                              >
                                <UserPlus className="w-3.5 h-3.5 inline mr-1" />
                                {task.status === 'failed' || task.status === 'assigned' || task.status === 'no_show' ? 'Re-assign' : 'Assign'}
                              </button>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))}
                </Fragment>
              );
            })}
          </tbody>
        </table>

        {vehicleGroups.length === 0 && (
          <div className="py-12 text-center text-sm text-gray-500">No tasks match your filters</div>
        )}
      </div>

      <BulkAssignModal
        open={showBulkAssign}
        onClose={() => setShowBulkAssign(false)}
        taskIds={[...selectedKeys]}
        onAssigned={() => { setShowBulkAssign(false); setSelectedKeys(new Set()); onRefresh(); }}
      />

      {showAssignSingle && (
        <SingleAssignModal
          task={showAssignSingle}
          onClose={() => setShowAssignSingle(null)}
          onAssigned={() => { setShowAssignSingle(null); onRefresh(); }}
        />
      )}
    </div>
  );
}

// ─── Single Task Assign Modal ─────────────────────────────────────
function SingleAssignModal({ task, onClose, onAssigned }: {
  task: Task; onClose: () => void; onAssigned: () => void;
}) {
  const [vendorId, setVendorId] = useState('');
  const [techId, setTechId] = useState('');
  const [scheduledDate, setScheduledDate] = useState('');
  const [scheduledTime, setScheduledTime] = useState('');
  const { data: vendors } = useApi<Vendor[]>('/vendors', { limit: 100 });
  const { data: technicians } = useApi<Technician[]>('/technicians', { limit: 100 });
  const { mutate, loading, error } = useMutation('patch', `/tasks/${task.id}/assign`);

  const selectedVendor = useMemo(() => (vendors ?? []).find((v) => v.id === vendorId), [vendors, vendorId]);
  const isInternal = selectedVendor?.name === INTERNAL_VENDOR_NAME;
  const vendorTechs = useMemo(() => {
    if (!vendorId) return [];
    return (technicians ?? []).filter((t) => t.vendor_id === vendorId && t.is_active);
  }, [technicians, vendorId]);

  const handleAssign = async () => {
    const result = await mutate({
      vendor_id: vendorId || undefined,
      ...(isInternal ? {
        technician_id: techId || undefined,
        scheduled_date: scheduledDate || undefined,
        scheduled_time: scheduledTime || undefined,
      } : {}),
    });
    if (result) onAssigned();
  };

  const canSubmit = vendorId && (!isInternal || techId);

  return (
    <Modal open onClose={onClose} title={task.status === 'failed' || task.status === 'assigned' || task.status === 'no_show' ? 'Re-assign Task' : 'Assign Task'}
      description={`${task.vehicle_vin} — ${task.device_type_code} (${task.type})`}
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button loading={loading} disabled={!canSubmit} onClick={handleAssign}>
          {isInternal ? 'Assign & Schedule' : 'Assign to Vendor'}
        </Button>
      </>}
    >
      {error && <div className="mb-4 p-3 rounded-button bg-error-muted border border-error/30 text-error text-sm">{error}</div>}
      <div className="space-y-4">
        {task.vendor_name && (
          <div className="p-2 bg-bg-elevated rounded-button text-xs text-gray-400">
            Currently assigned to: <span className="text-gray-200 font-medium">{task.vendor_name}</span>
          </div>
        )}
        <Select
          label="Vendor"
          options={[
            { value: '', label: 'Select vendor...' },
            ...(vendors ?? []).filter((v) => v.is_active).map((v) => ({ value: v.id, label: v.name })),
          ]}
          required
          value={vendorId}
          onChange={(e) => { setVendorId(e.target.value); setTechId(''); }}
        />

        {isInternal && (
          <>
            <Select
              label="Technician"
              options={[
                { value: '', label: 'Select technician...' },
                ...vendorTechs.map((t) => ({ value: t.id, label: t.name })),
              ]}
              required
              value={techId}
              onChange={(e) => setTechId(e.target.value)}
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Scheduled Date"
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
              />
              <Input
                label="Scheduled Time"
                type="time"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
              />
            </div>
          </>
        )}

        {vendorId && !isInternal && (
          <div className="p-3 bg-info-muted rounded-button text-info text-xs">
            Technician scheduling will be managed by the vendor partner manager.
          </div>
        )}
      </div>
    </Modal>
  );
}

// ─── Bulk Assign Modal ──────────────────────────────────────────
function BulkAssignModal({ open, onClose, taskIds, onAssigned }: {
  open: boolean; onClose: () => void; taskIds: string[]; onAssigned: () => void;
}) {
  const [vendorId, setVendorId] = useState('');
  const [techId, setTechId] = useState('');
  const [scheduledDate, setScheduledDate] = useState('');
  const [scheduledTime, setScheduledTime] = useState('');
  const { data: vendors } = useApi<Vendor[]>('/vendors', { limit: 100 });
  const { data: technicians } = useApi<Technician[]>('/technicians', { limit: 100 });
  const { mutate, loading, error } = useMutation('post', '/tasks/bulk-assign');

  const selectedVendor = useMemo(() => (vendors ?? []).find((v) => v.id === vendorId), [vendors, vendorId]);
  const isInternal = selectedVendor?.name === INTERNAL_VENDOR_NAME;
  const vendorTechs = useMemo(() => {
    if (!vendorId) return [];
    return (technicians ?? []).filter((t) => t.vendor_id === vendorId && t.is_active);
  }, [technicians, vendorId]);

  const handleAssign = async () => {
    const result = await mutate({
      task_ids: taskIds,
      vendor_id: vendorId || undefined,
      ...(isInternal ? {
        technician_id: techId || undefined,
        scheduled_date: scheduledDate || undefined,
        scheduled_time: scheduledTime || undefined,
      } : {}),
    });
    if (result) onAssigned();
  };

  const canSubmit = vendorId && (!isInternal || techId);

  return (
    <Modal open={open} onClose={onClose} title={`Bulk Assign ${taskIds.length} Tasks`}
      description={isInternal ? 'Assign and schedule selected tasks internally.' : 'Assign selected tasks to a vendor.'}
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button loading={loading} disabled={!canSubmit} onClick={handleAssign}>
          {isInternal ? 'Assign & Schedule' : 'Assign to Vendor'}
        </Button>
      </>}
    >
      {error && <div className="mb-4 p-3 rounded-button bg-error-muted border border-error/30 text-error text-sm">{error}</div>}
      <div className="space-y-4">
        <Select
          label="Vendor"
          options={[
            { value: '', label: 'Select vendor...' },
            ...(vendors ?? []).filter((v) => v.is_active).map((v) => ({ value: v.id, label: v.name })),
          ]}
          required
          value={vendorId}
          onChange={(e) => { setVendorId(e.target.value); setTechId(''); }}
        />

        {isInternal && (
          <>
            <Select
              label="Technician"
              options={[
                { value: '', label: 'Select technician...' },
                ...vendorTechs.map((t) => ({ value: t.id, label: t.name })),
              ]}
              required
              value={techId}
              onChange={(e) => setTechId(e.target.value)}
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Scheduled Date"
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
              />
              <Input
                label="Scheduled Time"
                type="time"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
              />
            </div>
          </>
        )}

        {vendorId && !isInternal && (
          <div className="p-3 bg-info-muted rounded-button text-info text-xs">
            {taskIds.length} task{taskIds.length !== 1 ? 's' : ''} will be assigned to the selected vendor. The vendor partner manager will schedule technicians.
          </div>
        )}
      </div>
    </Modal>
  );
}

// ─── Vendors Tab (per-vendor task breakdown) ──────────────────────
function VendorsTab({ projectId, tasks }: { projectId: string; tasks: Task[] }) {
  const { data: vendors } = useApi<Vendor[]>('/vendors', { limit: 100 });
  const { data: allPricing } = useApi<VendorPricing[]>('/vendors/vnd-0001/pricing'); // will be per-vendor

  // Group tasks by vendor and compute stats
  const vendorStats = useMemo(() => {
    const byVendor: Record<string, {
      name: string; tasks: Task[];
      assigned: number; completed: number; pending: number; failed: number; in_progress: number; scheduled: number;
      installCostCents: number; uninstallCostCents: number; noShowCostCents: number;
    }> = {};

    tasks.forEach((t) => {
      const name = t.vendor_name ?? 'Unassigned';
      if (!byVendor[name]) {
        byVendor[name] = { name, tasks: [], assigned: 0, completed: 0, pending: 0, failed: 0, in_progress: 0, scheduled: 0, installCostCents: 0, uninstallCostCents: 0, noShowCostCents: 0 };
      }
      const v = byVendor[name];
      v.tasks.push(t);
      if (t.status === 'assigned') v.assigned++;
      else if (t.status === 'completed') v.completed++;
      else if (t.status === 'pending') v.pending++;
      else if (t.status === 'failed' || t.status === 'no_show') v.failed++;
      else if (t.status === 'in_progress') v.in_progress++;
      else if (t.status === 'scheduled') v.scheduled++;

      // Estimate costs (using default rates if pricing unavailable)
      if (t.status === 'completed') {
        if (t.type === 'install') v.installCostCents += 7500;
        else v.uninstallCostCents += 4500;
      }
      if (t.status === 'no_show') v.noShowCostCents += 2500;
    });

    return Object.values(byVendor).sort((a, b) => b.tasks.length - a.tasks.length);
  }, [tasks]);

  const [expandedVendor, setExpandedVendor] = useState<string | null>(null);

  return (
    <div className="space-y-3">
      {vendorStats.length === 0 ? (
        <Card className="py-12 text-center">
          <Building2 className="w-8 h-8 text-gray-600 mx-auto mb-2" />
          <p className="text-sm text-gray-500">No vendors assigned yet</p>
        </Card>
      ) : (
        vendorStats.map((vs) => {
          const expanded = expandedVendor === vs.name;
          const total = vs.tasks.length;
          const completionPct = total > 0 ? Math.round((vs.completed / total) * 100) : 0;
          const totalCost = vs.installCostCents + vs.uninstallCostCents + vs.noShowCostCents;

          return (
            <div key={vs.name} className="card overflow-hidden">
              <button
                onClick={() => setExpandedVendor(expanded ? null : vs.name)}
                className="w-full text-left px-5 py-4 hover:bg-bg-elevated/50 transition-colors"
              >
                <div className="flex items-center gap-4">
                  <span className="text-gray-500">
                    {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2">
                      <Building2 className="w-4 h-4 text-gray-500" />
                      <span className="text-sm font-semibold text-gray-100">{vs.name}</span>
                      <span className="text-xs text-gray-500">{total} tasks</span>
                    </div>
                    {/* Progress bar */}
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-bg-border rounded-full overflow-hidden max-w-xs">
                        <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: `${completionPct}%` }} />
                      </div>
                      <span className="text-xs text-gray-400">{completionPct}%</span>
                    </div>
                  </div>
                  {/* Stat chips */}
                  <div className="flex items-center gap-3 text-xs flex-shrink-0">
                    {vs.completed > 0 && <span className="px-2 py-1 rounded bg-emerald-500/15 text-emerald-400">{vs.completed} done</span>}
                    {vs.pending > 0 && <span className="px-2 py-1 rounded bg-yellow-500/15 text-yellow-400">{vs.pending} pending</span>}
                    {vs.assigned > 0 && <span className="px-2 py-1 rounded bg-blue-500/15 text-blue-400">{vs.assigned} assigned</span>}
                    {vs.scheduled > 0 && <span className="px-2 py-1 rounded bg-cyan-500/15 text-cyan-400">{vs.scheduled} sched</span>}
                    {vs.in_progress > 0 && <span className="px-2 py-1 rounded bg-orange-500/15 text-orange-400">{vs.in_progress} active</span>}
                    {vs.failed > 0 && <span className="px-2 py-1 rounded bg-red-500/15 text-red-400">{vs.failed} failed</span>}
                  </div>
                  <div className="text-right flex-shrink-0 ml-4">
                    <p className="text-sm font-bold text-gray-200">{formatCents(totalCost)}</p>
                    <p className="text-[10px] text-gray-500">est. cost</p>
                  </div>
                </div>
              </button>

              {expanded && (
                <div className="border-t border-bg-border px-5 py-3 bg-bg-primary/30">
                  {/* Cost breakdown */}
                  <div className="grid grid-cols-3 gap-4 mb-3 p-3 bg-bg-card rounded-button">
                    <div>
                      <p className="text-[10px] text-gray-500 uppercase">Install costs</p>
                      <p className="text-sm font-semibold text-gray-200">{formatCents(vs.installCostCents)}</p>
                      <p className="text-[10px] text-gray-500">{vs.completed} completed installs</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-gray-500 uppercase">Uninstall costs</p>
                      <p className="text-sm font-semibold text-gray-200">{formatCents(vs.uninstallCostCents)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-gray-500 uppercase">No-Show costs</p>
                      <p className="text-sm font-semibold text-red-400">{formatCents(vs.noShowCostCents)}</p>
                      <p className="text-[10px] text-gray-500">{vs.failed} no-shows</p>
                    </div>
                  </div>
                  {/* Task list */}
                  <div className="divide-y divide-bg-border/50">
                    {vs.tasks.slice(0, 10).map((t) => (
                      <div key={t.id} className="flex items-center gap-3 py-2 text-xs">
                        <span className="font-mono text-gray-300 w-36">{t.vehicle_vin}</span>
                        <Badge variant={t.type === 'install' ? 'info' : 'warning'} className="text-[10px]">{t.type}</Badge>
                        <span className="text-gray-400 w-20">{t.device_type_code}</span>
                        <span className="text-gray-500 w-28">{t.technician_name ?? '—'}</span>
                        <StatusBadge status={t.status} />
                        <span className="text-gray-500 ml-auto">
                          {t.scheduled_date ? new Date(t.scheduled_date).toLocaleDateString() : '—'}
                        </span>
                      </div>
                    ))}
                    {vs.tasks.length > 10 && (
                      <p className="text-xs text-gray-500 py-2">+ {vs.tasks.length - 10} more tasks</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}

// ─── Timeline Tab (Recent Activity with meaningful context) ─────
function TimelineTab({ projectId, tasks }: { projectId: string; tasks: Task[] }) {
  // Build activity from tasks and audit log
  const { data: timeline } = useApi<AuditLog[]>(`/projects/${projectId}/timeline`);

  // Synthesize meaningful events from task data
  const events = useMemo(() => {
    const items: { id: string; icon: typeof CheckCircle2; color: string; title: string; detail: string; time: string }[] = [];

    // Completed tasks
    tasks.filter((t) => t.completed_at).forEach((t) => {
      items.push({
        id: `complete-${t.id}`,
        icon: CheckCircle2,
        color: 'text-emerald-400',
        title: `${t.type === 'install' ? 'Install' : 'Uninstall'} completed`,
        detail: `${t.vehicle_vin} — ${t.device_type_code}${t.completed_by_name ? ` by ${t.completed_by_name}` : ''}${t.vendor_name ? ` (${t.vendor_name})` : ''}`,
        time: t.completed_at!,
      });
    });

    // No-show tasks
    tasks.filter((t) => t.status === 'no_show').forEach((t) => {
      items.push({
        id: `fail-${t.id}`,
        icon: XCircle,
        color: 'text-amber-400',
        title: 'No-show recorded',
        detail: `${t.vehicle_vin} — ${NO_SHOW_REASON_LABELS[t.no_show_reason ?? ''] ?? t.no_show_reason ?? 'No reason recorded'}${t.vendor_name ? ` (${t.vendor_name})` : ''}`,
        time: t.updated_at,
      });
    });

    // Vendor assignments
    tasks.filter((t) => t.vendor_name && t.status === 'assigned').forEach((t) => {
      items.push({
        id: `assign-${t.id}`,
        icon: Building2,
        color: 'text-blue-400',
        title: `Assigned to ${t.vendor_name}`,
        detail: `${t.vehicle_vin} — ${t.device_type_code}${t.technician_name ? `, tech: ${t.technician_name}` : ''}`,
        time: t.updated_at,
      });
    });

    // Scheduled tasks
    tasks.filter((t) => t.status === 'scheduled' && t.scheduled_date).forEach((t) => {
      items.push({
        id: `sched-${t.id}`,
        icon: Clock,
        color: 'text-cyan-400',
        title: `Scheduled for ${new Date(t.scheduled_date!).toLocaleDateString()}`,
        detail: `${t.vehicle_vin} — ${t.device_type_code}${t.technician_name ? `, tech: ${t.technician_name}` : ''}`,
        time: t.updated_at,
      });
    });

    // Audit log events
    (timeline ?? []).forEach((event) => {
      if (event.action === 'created') {
        items.push({
          id: `audit-${event.id}`,
          icon: Plus,
          color: 'text-violet-400',
          title: 'Project created',
          detail: event.actor_email ?? '',
          time: event.created_at,
        });
      } else if (event.action === 'status_change') {
        items.push({
          id: `audit-${event.id}`,
          icon: AlertTriangle,
          color: 'text-yellow-400',
          title: `Status → ${event.changes?.status?.new ?? 'unknown'}`,
          detail: `${event.actor_email} changed from ${event.changes?.status?.old ?? 'unknown'}`,
          time: event.created_at,
        });
      }
    });

    // Sort newest first
    return items.sort((a, b) => b.time.localeCompare(a.time)).slice(0, 30);
  }, [tasks, timeline]);

  return (
    <div className="max-w-3xl">
      {events.length === 0 ? (
        <Card className="py-12 text-center">
          <Clock className="w-8 h-8 text-gray-600 mx-auto mb-2" />
          <p className="text-sm text-gray-500">No activity recorded yet</p>
        </Card>
      ) : (
        <div className="relative pl-6">
          <div className="absolute left-[11px] top-2 bottom-2 w-px bg-bg-border" />
          {events.map((event) => {
            const Icon = event.icon;
            return (
              <div key={event.id} className="relative flex gap-4 pb-5 last:pb-0">
                <div className="absolute left-[-13px] w-6 h-6 rounded-full bg-bg-secondary border-2 border-bg-border flex items-center justify-center">
                  <Icon className={`w-3 h-3 ${event.color}`} />
                </div>
                <div className="flex-1 ml-4">
                  <p className="text-sm text-gray-200 font-medium">{event.title}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{event.detail}</p>
                  <p className="text-[10px] text-gray-600 mt-0.5">
                    {new Date(event.time).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Billing & POs Tab ──────────────────────────────────────────
function BillingTab({ projectId, onGeneratePO }: { projectId: string; onGeneratePO: () => void }) {
  const { data: billingItems } = useApi<Array<{
    id: string; vendor_name: string; period_start: string; period_end: string;
    install_count: number; uninstall_count?: number; no_show_count?: number;
    total_amount_cents: number; status: string; coupa_po_number?: string;
  }>>(`/projects/${projectId}/billing`);

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-gray-400">Purchase orders and billing for this project</p>
        <Button size="sm" onClick={onGeneratePO}>
          <FileText className="w-3.5 h-3.5" /> Generate PO
        </Button>
      </div>

      <div className="space-y-3">
        {(billingItems ?? []).length === 0 ? (
          <Card className="py-12 text-center">
            <DollarSign className="w-8 h-8 text-gray-600 mx-auto mb-2" />
            <p className="text-sm text-gray-500">No billing records for this project yet</p>
          </Card>
        ) : (
          (billingItems ?? []).map((item) => (
            <Card key={item.id} padding={false} className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-gray-200">{item.vendor_name}</span>
                    <StatusBadge status={item.status} />
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {new Date(item.period_start).toLocaleDateString()} — {new Date(item.period_end).toLocaleDateString()}
                    {item.coupa_po_number && <> &middot; PO: {item.coupa_po_number}</>}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold text-gray-100">{formatCents(item.total_amount_cents)}</p>
                  <p className="text-xs text-gray-500">
                    {item.install_count} installs
                    {(item.uninstall_count ?? 0) > 0 && `, ${item.uninstall_count} uninstalls`}
                    {(item.no_show_count ?? 0) > 0 && `, ${item.no_show_count} no-shows`}
                  </p>
                </div>
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}

// ─── Generate PO Modal (real pricing calculation) ───────────────
interface POLineItem {
  id: string; type: string; device_type_code: string;
  vehicle_vin: string; amount_cents: number; task_id: string;
}

function GeneratePOModal({ open, onClose, projectId, projectName, tasks: projectTasks }: {
  open: boolean; onClose: () => void; projectId: string; projectName: string; tasks: Task[];
}) {
  const [form, setForm] = useState({ vendor_id: '', period_start: '', period_end: '' });
  const [generated, setGenerated] = useState<{
    po_number: string; vendor_name: string; total: number;
    install_count: number; uninstall_count: number; no_show_count: number;
    install_cost: number; uninstall_cost: number; no_show_cost: number;
    line_items: POLineItem[];
  } | null>(null);
  const [step, setStep] = useState<'form' | 'preview' | 'done'>('form');

  const { data: vendors } = useApi<Vendor[]>('/vendors', { limit: 100 });
  const { mutate, loading, error } = useMutation('post', '/billing/generate');

  const vendorOptions = [
    { value: '', label: 'Select vendor...' },
    ...(vendors ?? []).filter((v) => v.is_active).map((v) => ({ value: v.id, label: v.name })),
  ];

  // Calculate preview from task data before submitting
  const preview = useMemo(() => {
    if (!form.vendor_id) return null;
    const vendor = vendors?.find((v) => v.id === form.vendor_id);
    if (!vendor) return null;

    const vendorTasks = projectTasks.filter((t) => t.vendor_name === vendor.name);
    const installs = vendorTasks.filter((t) => t.status === 'completed' && t.type === 'install');
    const uninstalls = vendorTasks.filter((t) => t.status === 'completed' && t.type === 'uninstall');
    const noShows = vendorTasks.filter((t) => t.status === 'no_show');

    return {
      vendor_name: vendor.name,
      install_count: installs.length,
      uninstall_count: uninstalls.length,
      no_show_count: noShows.length,
      total_tasks: vendorTasks.length,
    };
  }, [form.vendor_id, vendors, projectTasks]);

  const handleGenerate = async () => {
    const result = await mutate({ project_id: projectId, ...form }) as Record<string, unknown> | null;
    if (result) {
      const data = (result as { data?: Record<string, unknown> })?.data ?? result;
      setGenerated({
        po_number: String(data.coupa_po_number ?? `PO-${Date.now()}`),
        vendor_name: String(data.vendor_name ?? ''),
        total: Number(data.total_amount_cents ?? 0),
        install_count: Number(data.install_count ?? 0),
        uninstall_count: Number(data.uninstall_count ?? 0),
        no_show_count: Number(data.no_show_count ?? 0),
        install_cost: Number(data.install_cost_cents ?? 0),
        uninstall_cost: Number(data.uninstall_cost_cents ?? 0),
        no_show_cost: Number(data.no_show_cost_cents ?? 0),
        line_items: (data.line_items as POLineItem[] | undefined) ?? [],
      });
      setStep('done');
    }
  };

  const handleClose = () => {
    setGenerated(null);
    setStep('form');
    setForm({ vendor_id: '', period_start: '', period_end: '' });
    onClose();
  };

  return (
    <Modal open={open} onClose={handleClose} title="Generate Purchase Order" size="lg"
      footer={step === 'done' ? (
        <Button onClick={handleClose}>Done</Button>
      ) : (
        <>
          <Button variant="secondary" onClick={handleClose}>Cancel</Button>
          <Button loading={loading} disabled={!form.vendor_id || !form.period_start || !form.period_end} onClick={handleGenerate}>
            Generate PO
          </Button>
        </>
      )}
    >
      {error && <div className="mb-4 p-3 rounded-button bg-error-muted border border-error/30 text-error text-sm">{error}</div>}

      {step === 'done' && generated ? (
        <div className="space-y-4">
          <div className="text-center py-3">
            <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto mb-2" />
            <h3 className="text-lg font-semibold text-gray-100">Purchase Order Generated</h3>
          </div>

          <div className="border border-bg-border rounded-card p-5 bg-bg-primary">
            <div className="flex items-start justify-between mb-5">
              <div>
                <h4 className="text-base font-bold text-gray-100">PURCHASE ORDER</h4>
                <p className="text-sm text-blue-400 font-mono mt-1">{generated.po_number}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-gray-500">Issue Date</p>
                <p className="text-sm text-gray-300">{new Date().toLocaleDateString()}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 mb-5">
              <div>
                <p className="text-xs text-gray-500 mb-1">Project</p>
                <p className="text-sm text-gray-200">{projectName}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500 mb-1">Vendor</p>
                <p className="text-sm font-medium text-gray-200">{generated.vendor_name}</p>
              </div>
            </div>

            <div className="border-t border-bg-border pt-4 mb-4">
              <p className="text-xs text-gray-500 mb-2 uppercase font-semibold">Line Items</p>
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-gray-500 border-b border-bg-border">
                    <th className="text-left py-1.5 font-medium">Type</th>
                    <th className="text-left py-1.5 font-medium">Count</th>
                    <th className="text-right py-1.5 font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {generated.install_count > 0 && (
                    <tr className="border-b border-bg-border/50">
                      <td className="py-1.5 text-gray-300">Installations</td>
                      <td className="py-1.5 text-gray-300">{generated.install_count}</td>
                      <td className="py-1.5 text-gray-200 text-right">{formatCents(generated.install_cost)}</td>
                    </tr>
                  )}
                  {generated.uninstall_count > 0 && (
                    <tr className="border-b border-bg-border/50">
                      <td className="py-1.5 text-gray-300">Uninstallations</td>
                      <td className="py-1.5 text-gray-300">{generated.uninstall_count}</td>
                      <td className="py-1.5 text-gray-200 text-right">{formatCents(generated.uninstall_cost)}</td>
                    </tr>
                  )}
                  {generated.no_show_count > 0 && (
                    <tr className="border-b border-bg-border/50">
                      <td className="py-1.5 text-red-400">No-Shows</td>
                      <td className="py-1.5 text-red-400">{generated.no_show_count}</td>
                      <td className="py-1.5 text-red-400 text-right">{formatCents(generated.no_show_cost)}</td>
                    </tr>
                  )}
                </tbody>
                <tfoot>
                  <tr className="border-t border-bg-border font-semibold">
                    <td className="py-2 text-gray-200">Total</td>
                    <td></td>
                    <td className="py-2 text-gray-100 text-right text-sm">{formatCents(generated.total)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {generated.line_items.length > 0 && (
              <div className="border-t border-bg-border pt-3">
                <p className="text-xs text-gray-500 mb-2 uppercase font-semibold">Detail ({generated.line_items.length} items)</p>
                <div className="max-h-40 overflow-y-auto space-y-1">
                  {generated.line_items.map((li) => (
                    <div key={li.id} className="flex items-center justify-between text-xs py-1">
                      <span className="font-mono text-gray-400">{li.vehicle_vin}</span>
                      <Badge variant={li.type === 'install' ? 'info' : li.type === 'uninstall' ? 'warning' : 'error'} className="text-[10px]">
                        {li.type}
                      </Badge>
                      <span className="text-gray-400">{li.device_type_code}</span>
                      <span className="text-gray-200 font-medium">{formatCents(li.amount_cents)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-center gap-2 text-xs text-gray-500">
            <FileText className="w-3.5 h-3.5" />
            PO document is ready for Coupa sync
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <Select label="Vendor" options={vendorOptions} required value={form.vendor_id} onChange={(e) => setForm({ ...form, vendor_id: e.target.value })} />
          <div className="grid grid-cols-2 gap-4">
            <Input label="Period Start" type="date" required value={form.period_start} onChange={(e) => setForm({ ...form, period_start: e.target.value })} />
            <Input label="Period End" type="date" required value={form.period_end} onChange={(e) => setForm({ ...form, period_end: e.target.value })} />
          </div>

          {/* Live preview of what will be billed */}
          {preview && (
            <div className="p-3 bg-bg-card rounded-card border border-bg-border">
              <p className="text-xs text-gray-500 uppercase font-semibold mb-2">Preview: {preview.vendor_name}</p>
              <div className="grid grid-cols-4 gap-3 text-center">
                <div>
                  <p className="text-lg font-bold text-gray-100">{preview.total_tasks}</p>
                  <p className="text-[10px] text-gray-500">Total Tasks</p>
                </div>
                <div>
                  <p className="text-lg font-bold text-emerald-400">{preview.install_count}</p>
                  <p className="text-[10px] text-gray-500">Installs Done</p>
                </div>
                <div>
                  <p className="text-lg font-bold text-orange-400">{preview.uninstall_count}</p>
                  <p className="text-[10px] text-gray-500">Uninstalls Done</p>
                </div>
                <div>
                  <p className="text-lg font-bold text-red-400">{preview.no_show_count}</p>
                  <p className="text-[10px] text-gray-500">No-Shows</p>
                </div>
              </div>
              <p className="text-[10px] text-gray-500 mt-2">
                Costs calculated from vendor&apos;s contracted rates per device type.
              </p>
            </div>
          )}

          {!preview && (
            <div className="p-3 bg-info-muted rounded-button text-info text-xs">
              Select a vendor to see a preview of billable tasks. Costs are auto-calculated from the vendor&apos;s contracted pricing per device type.
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

// ─── Upload CSV Modal ───────────────────────────────────────────
function UploadVehiclesModal({ open, onClose, projectId, onUploaded }: {
  open: boolean; onClose: () => void; projectId: string; onUploaded: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleUpload = async () => {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const { api } = await import('@/lib/api/client');
      await api.upload(`/projects/${projectId}/vehicles/upload`, formData);
      onUploaded();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Upload Vehicles CSV"
      description="Required: vin, device_type_code. Optional: year, make, model, color, location"
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button loading={uploading} disabled={!file} onClick={handleUpload}>Upload</Button>
      </>}
    >
      {error && <div className="mb-4 p-3 rounded-button bg-error-muted border border-error/30 text-error text-sm">{error}</div>}
      <div className="border-2 border-dashed border-bg-border rounded-card p-8 text-center">
        <input type="file" accept=".csv" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="hidden" id="csv-upload" />
        <label htmlFor="csv-upload" className="cursor-pointer">
          <Upload className="w-8 h-8 text-gray-500 mx-auto mb-2" />
          <p className="text-sm text-gray-300">{file ? file.name : 'Click to select a CSV file'}</p>
          <p className="text-xs text-gray-500 mt-1">CSV files only, max 10MB</p>
        </label>
      </div>
    </Modal>
  );
}

// ─── Add Task Modal ─────────────────────────────────────────────
function AddTaskModal({ open, onClose, vehicles, onCreated }: {
  open: boolean; onClose: () => void; vehicles: Vehicle[]; onCreated: () => void;
}) {
  const [form, setForm] = useState({ vehicle_id: '', type: 'install', device_type_code: 'ELD-400', notes: '' });
  const { mutate, loading, error } = useMutation('post', '/tasks');

  const vehicleOptions = vehicles.map((v) => ({
    value: v.id,
    label: `${v.vin} — ${[v.year, v.make, v.model].filter(Boolean).join(' ')}`,
  }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = await mutate({ ...form, project_id: vehicles[0]?.project_id });
    if (result) {
      setForm({ vehicle_id: '', type: 'install', device_type_code: 'ELD-400', notes: '' });
      onCreated();
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Add Task Manually"
      description="Create a new install or rework task"
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button loading={loading} onClick={() => (document.getElementById('add-task-form') as HTMLFormElement)?.requestSubmit()}>
          Create Task
        </Button>
      </>}
    >
      <form id="add-task-form" onSubmit={handleSubmit} className="space-y-4">
        {error && <div className="p-3 rounded-button bg-error-muted border border-error/30 text-error text-sm">{error}</div>}
        <Select label="Vehicle" options={vehicleOptions} required value={form.vehicle_id} onChange={(e) => setForm({ ...form, vehicle_id: e.target.value })} />
        <div className="grid grid-cols-2 gap-4">
          <Select label="Task Type" options={[
            { value: 'install', label: 'Fresh Install' },
            { value: 'uninstall', label: 'Uninstall' },
          ]} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} />
          <Select label="Device Type" options={[
            { value: 'ELD-400', label: 'ELD-400' },
            { value: 'GPS-200', label: 'GPS-200' },
            { value: 'DASHCAM-X1', label: 'DASHCAM-X1' },
          ]} value={form.device_type_code} onChange={(e) => setForm({ ...form, device_type_code: e.target.value })} />
        </div>
      </form>
    </Modal>
  );
}
