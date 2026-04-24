'use client';

import { useState, useMemo } from 'react';
import { ChevronDown, ChevronRight, CheckCircle2, XCircle, Clock, Truck, Check, Download, Filter, X, Wifi, WifiOff, HelpCircle, AlertTriangle } from 'lucide-react';
import { PageHeader } from '@/components/layout';
import { Card, StatusBadge, Badge, Button, Select, DataTable } from '@/components/ui';
import type { Column } from '@/components/ui/table';
import { useApi } from '@/lib/hooks/use-api';
import type { Project, Vehicle, Task } from '@/types';

/** Returns true if the vehicle has ≥1 no-show task with no subsequent completed task */
function isReschedulingRequired(tasks: Task[]): boolean {
  const hasNoShow = tasks.some((t) => t.status === 'no_show');
  if (!hasNoShow) return false;
  const hasCompletedAfterNoShow = tasks.some((t) => t.status === 'completed');
  return !hasCompletedAfterNoShow;
}

// ─── Milestone definitions ─────────────────────────────────────
const MILESTONES = [
  { label: 'Vehicles Uploaded', key: 'uploaded' },
  { label: 'Vendors Assigned', key: 'assigned' },
  { label: 'Scheduling', key: 'scheduling' },
  { label: 'In Progress', key: 'in_progress' },
  { label: 'Completed', key: 'completed' },
];

function getMilestoneStep(project: Project): number {
  if (project.status === 'completed') return 5;
  if (project.completed_tasks > 0) return 4;
  if (project.status === 'in_progress' || project.status === 'active') return 3;
  if (project.total_vehicles > 0) return 2;
  return 1;
}

function MilestoneProgress({ project }: { project: Project }) {
  const currentStep = getMilestoneStep(project);

  return (
    <div className="flex items-center gap-0 w-full">
      {MILESTONES.map((ms, i) => {
        const stepNum = i + 1;
        const isDone = stepNum < currentStep;
        const isCurrent = stepNum === currentStep;
        return (
          <div key={ms.key} className="flex-1 flex items-center">
            <div className="flex flex-col items-center relative">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-colors ${
                isDone
                  ? 'bg-violet-500 border-violet-500 text-white'
                  : isCurrent
                    ? 'bg-violet-500/20 border-violet-500 text-violet-400'
                    : 'bg-bg-elevated border-bg-border text-gray-600'
              }`}>
                {isDone ? <Check className="w-3.5 h-3.5" /> : stepNum}
              </div>
              <span className={`text-[10px] mt-1 whitespace-nowrap ${isCurrent ? 'text-violet-400 font-medium' : isDone ? 'text-gray-400' : 'text-gray-600'}`}>
                {ms.label}
              </span>
            </div>
            {i < MILESTONES.length - 1 && (
              <div className={`flex-1 h-0.5 mx-1 ${stepNum < currentStep ? 'bg-violet-500' : 'bg-bg-border'}`} />
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function CustomerProjectsPage() {
  const { data: overview } = useApi<{ projects: Project[] }>('/portal/overview');
  const { data: vehicles } = useApi<Vehicle[]>('/portal/vehicles', { limit: 500 });
  const { data: allTasks } = useApi<Task[]>('/tasks', { limit: 500 });
  const [expandedProject, setExpandedProject] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [deviceStatusFilter, setDeviceStatusFilter] = useState('');

  const projects = overview?.projects ?? [];

  const tasksByVehicle = useMemo(() => {
    const map: Record<string, Task[]> = {};
    (allTasks ?? []).forEach((t) => { (map[t.vehicle_id] ??= []).push(t); });
    return map;
  }, [allTasks]);

  // Build enriched vehicle rows for the selected project
  const getProjectVehicles = (projectId: string) => {
    let vList = (vehicles ?? []).filter((v) => v.project_id === projectId);

    // Apply status filter
    if (statusFilter === 'rescheduling_required') {
      vList = vList.filter((v) => isReschedulingRequired(tasksByVehicle[v.id] ?? []));
    } else if (statusFilter) {
      vList = vList.filter((v) => v.status === statusFilter);
    }

    // Apply device status filter
    if (deviceStatusFilter) {
      vList = vList.filter((v) => {
        const vTasks = tasksByVehicle[v.id] ?? [];
        return vTasks.some((t) => t.device_working_status === deviceStatusFilter);
      });
    }

    return vList;
  };

  const handleExport = (projectId: string) => {
    const pVehicles = getProjectVehicles(projectId);
    const rows = pVehicles.map((v) => {
      const vTasks = tasksByVehicle[v.id] ?? [];
      const latestTask = vTasks.sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0];
      const serials = vTasks.filter((t) => t.device_serial).map((t) => t.device_serial).join('; ');
      return [
        v.vin,
        [v.year, v.make, v.model].filter(Boolean).join(' '),
        `${v.location_city ?? ''} ${v.location_state ?? ''}`.trim(),
        v.status,
        vTasks.length > 0 ? vTasks.map((t) => t.device_type_code).join('; ') : '',
        latestTask?.device_working_status ?? '',
        latestTask?.completed_at ? new Date(latestTask.completed_at).toLocaleDateString() : '',
        serials,
      ].join(',');
    });
    const csv = ['VIN,Vehicle,Location,Status,Devices,Device Status,Install Date,Device Serials', ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `project-vehicles-${projectId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const vehicleColumns: Column<Vehicle & { _tasks: Task[] }>[] = [
    {
      key: 'vin',
      header: 'VIN',
      sortable: true,
      render: (row) => <span className="font-mono text-xs text-gray-200">{row.vin}</span>,
    },
    {
      key: 'make',
      header: 'Vehicle',
      sortable: true,
      render: (row) => (
        <span className="text-xs text-gray-300">
          {[row.year, row.make, row.model].filter(Boolean).join(' ') || '—'}
        </span>
      ),
    },
    {
      key: 'location_city',
      header: 'Location',
      sortable: true,
      render: (row) => (
        <span className="text-xs text-gray-400">
          {[row.location_city, row.location_state].filter(Boolean).join(', ') || '—'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Vehicle Status',
      sortable: true,
      render: (row) => {
        if (isReschedulingRequired(row._tasks)) {
          return (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400 bg-amber-500/10 border border-amber-500/25 rounded-full px-2.5 py-0.5">
              <AlertTriangle className="w-3 h-3" /> Re-scheduling Required
            </span>
          );
        }
        return <StatusBadge status={row.status} />;
      },
    },
    {
      key: 'devices',
      header: 'Devices',
      render: (row) => {
        const devices = [...new Set(row._tasks.map((t) => t.device_type_code))];
        return devices.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {devices.map((d) => <Badge key={d} variant="default" className="text-[10px]">{d}</Badge>)}
          </div>
        ) : <span className="text-xs text-gray-600">—</span>;
      },
    },
    {
      key: 'device_status',
      header: 'Device Status',
      sortable: true,
      sortKey: 'device_status_sort',
      render: (row) => {
        const statuses = row._tasks.map((t) => t.device_working_status).filter(Boolean);
        if (statuses.length === 0) return <span className="text-xs text-gray-600">—</span>;
        const hasNotWorking = statuses.includes('not_working');
        const allWorking = statuses.every((s) => s === 'working');
        if (hasNotWorking) return <span className="flex items-center gap-1 text-xs text-red-400"><WifiOff className="w-3 h-3" /> Issue</span>;
        if (allWorking) return <span className="flex items-center gap-1 text-xs text-emerald-400"><Wifi className="w-3 h-3" /> OK</span>;
        return <span className="flex items-center gap-1 text-xs text-yellow-400"><HelpCircle className="w-3 h-3" /> Partial</span>;
      },
    },
    {
      key: 'install_date',
      header: 'Install Date',
      sortable: true,
      render: (row) => {
        const completed = row._tasks.filter((t) => t.completed_at).sort((a, b) => (b.completed_at ?? '').localeCompare(a.completed_at ?? ''));
        if (completed.length === 0) return <span className="text-xs text-gray-600">—</span>;
        return (
          <span className="text-xs text-gray-300">
            {new Date(completed[0].completed_at!).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
          </span>
        );
      },
    },
    {
      key: 'serial',
      header: 'Device Serial',
      render: (row) => {
        const serials = row._tasks.filter((t) => t.device_serial).map((t) => t.device_serial!);
        if (serials.length === 0) return <span className="text-xs text-gray-600">—</span>;
        return (
          <div className="flex flex-col gap-0.5">
            {serials.map((s) => (
              <span key={s} className="font-mono text-xs text-emerald-400">{s}</span>
            ))}
          </div>
        );
      },
    },
    {
      key: 'task_status',
      header: 'Tasks',
      render: (row) => {
        const done = row._tasks.filter((t) => t.status === 'completed').length;
        const total = row._tasks.length;
        if (total === 0) return <span className="text-xs text-gray-600">—</span>;
        return (
          <span className={`text-xs font-medium ${done === total ? 'text-emerald-400' : 'text-gray-400'}`}>
            {done}/{total}
          </span>
        );
      },
    },
  ];

  return (
    <div>
      <PageHeader title="My Projects" description="View installation progress for your projects" />

      <div className="space-y-4">
        {projects.map((project) => {
          const expanded = expandedProject === project.id;
          const pct = project.total_tasks > 0 ? Math.round((project.completed_tasks / project.total_tasks) * 100) : 0;

          return (
            <div key={project.id} className="card overflow-hidden">
              {/* Project header */}
              <button
                onClick={() => setExpandedProject(expanded ? null : project.id)}
                className="w-full text-left px-5 py-4 hover:bg-bg-elevated/50 transition-colors"
              >
                <div className="flex items-start gap-3">
                  <span className="text-gray-500 mt-0.5">
                    {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-sm font-semibold text-gray-100">{project.name}</span>
                      <StatusBadge status={project.status} />
                      {project.start_date && (
                        <span className="text-xs text-gray-500">
                          Started: {new Date(project.start_date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                        </span>
                      )}
                      {project.target_completion_date && (
                        <span className="text-xs text-gray-500">
                          Target: {new Date(project.target_completion_date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-4 text-xs text-gray-400 mb-3">
                      <span>{project.total_vehicles} vehicles</span>
                      <span>{project.completed_tasks}/{project.total_tasks} tasks done</span>
                    </div>
                    <MilestoneProgress project={project} />
                  </div>
                  <div className="text-right flex-shrink-0 ml-4">
                    <span className="text-2xl font-bold text-violet-400">{pct}%</span>
                  </div>
                </div>
              </button>

              {/* Expanded: vehicle table */}
              {expanded && (
                <div className="border-t border-bg-border bg-bg-primary/30 p-4">
                  {/* Filter bar + export */}
                  <div className="flex flex-wrap items-center gap-3 mb-3">
                    <Select
                      options={[
                        { value: '', label: 'All Vehicle Status' },
                        { value: 'pending', label: 'Pending' },
                        { value: 'scheduled', label: 'Scheduled' },
                        { value: 'in_progress', label: 'In Progress' },
                        { value: 'completed', label: 'Completed' },
                        { value: 'rescheduling_required', label: 'Re-scheduling Required' },
                      ]}
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="w-52"
                    />
                    <Select
                      options={[
                        { value: '', label: 'All Device Status' },
                        { value: 'working', label: 'Working' },
                        { value: 'not_working', label: 'Not Working' },
                        { value: 'unknown', label: 'Unknown' },
                      ]}
                      value={deviceStatusFilter}
                      onChange={(e) => setDeviceStatusFilter(e.target.value)}
                      className="w-40"
                    />
                    {(statusFilter || deviceStatusFilter) && (
                      <button
                        onClick={() => { setStatusFilter(''); setDeviceStatusFilter(''); }}
                        className="text-xs text-gray-500 hover:text-gray-300 flex items-center gap-1"
                      >
                        <X className="w-3 h-3" /> Clear
                      </button>
                    )}
                    <div className="ml-auto">
                      <Button variant="secondary" size="sm" onClick={() => handleExport(project.id)}>
                        <Download className="w-3.5 h-3.5" /> Export CSV
                      </Button>
                    </div>
                  </div>

                  <DataTable
                    columns={vehicleColumns}
                    data={getProjectVehicles(project.id).map((v) => ({
                      ...v,
                      _tasks: tasksByVehicle[v.id] ?? [],
                      device_status_sort: (tasksByVehicle[v.id] ?? []).some((t) => t.device_working_status === 'not_working') ? 'a' : 'z',
                    }))}
                    keyField="id"
                    globalFilter
                    emptyMessage="No vehicles match your filters"
                  />
                </div>
              )}
            </div>
          );
        })}
        {projects.length === 0 && (
          <Card className="py-12 text-center">
            <Truck className="w-8 h-8 text-gray-600 mx-auto mb-2" />
            <p className="text-sm text-gray-500">No active projects</p>
          </Card>
        )}
      </div>
    </div>
  );
}
