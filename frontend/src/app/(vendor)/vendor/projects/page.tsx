'use client';

import { useState, useMemo, useRef } from 'react';
import {
  Search, ChevronDown, ChevronRight,
  Download, Upload, UserPlus, FileSpreadsheet, AlertTriangle,
} from 'lucide-react';
import { PageHeader } from '@/components/layout';
import { Card, Button, Select, StatusBadge, Badge, Modal, DataTable, NoShowModal } from '@/components/ui';
import type { Column } from '@/components/ui/table';
import { useApi, useMutation } from '@/lib/hooks/use-api';
import type { Project, Task, Technician, Vehicle } from '@/types';

const STATUS_PILLS = [
  { value: '', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'assigned', label: 'Assigned' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
  { value: 'failed', label: 'Failed' },
  { value: 'no_show', label: 'No Show' },
];

export default function VendorProjectsPage() {
  const { data: projects } = useApi<Project[]>('/vendor/projects');
  const { data: allTasks, refetch: refetchTasks } = useApi<Task[]>('/vendor/tasks');
  const { data: allVehicles } = useApi<Vehicle[]>('/vehicles', { limit: 500 });
  const { data: technicians } = useApi<Technician[]>('/vendor/technicians');
  const [expandedProject, setExpandedProject] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [showBulkAssign, setShowBulkAssign] = useState(false);
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(new Set());
  const [showAssignSingle, setShowAssignSingle] = useState<Task | null>(null);
  const [noShowTask, setNoShowTask] = useState<Task | null>(null);
  const [taskStatusFilter, setTaskStatusFilter] = useState('');
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadProjectId, setUploadProjectId] = useState<string | null>(null);

  const vehicleMap = useMemo(() => {
    const map: Record<string, Vehicle> = {};
    (allVehicles ?? []).forEach((v) => { map[v.id] = v; });
    return map;
  }, [allVehicles]);

  const tasksByProject = useMemo(() => {
    const map: Record<string, Task[]> = {};
    (allTasks ?? []).forEach((t) => { (map[t.project_id] ??= []).push(t); });
    return map;
  }, [allTasks]);

  const filtered = useMemo(() => {
    let result = projects ?? [];
    if (statusFilter) result = result.filter((p) => p.status === statusFilter);
    if (search) {
      const q = search.toLowerCase();
      result = result.filter((p) => p.name.toLowerCase().includes(q) || p.customer_name?.toLowerCase().includes(q));
    }
    return result;
  }, [projects, statusFilter, search]);

  const getFilteredTasks = (projectId: string) => {
    let pTasks = tasksByProject[projectId] ?? [];
    if (taskStatusFilter) pTasks = pTasks.filter((t) => t.status === taskStatusFilter);
    return pTasks;
  };

  /** Export all tasks for a project as CSV */
  const handleExportCsv = (projectId: string, projectName: string) => {
    const pTasks = tasksByProject[projectId] ?? [];
    const header = 'Task ID,VIN,Vehicle,Device,Type,Location City,Location State,Location Address,Status,Scheduled Date,Technician,Notes';
    const rows = pTasks.map((t) => {
      const vehicle = vehicleMap[t.vehicle_id];
      return [
        t.id.toUpperCase(),
        t.vehicle_vin ?? '',
        [t.vehicle_year, t.vehicle_make, t.vehicle_model].filter(Boolean).join(' '),
        t.device_type_code,
        t.type,
        vehicle?.location_city ?? '',
        vehicle?.location_state ?? '',
        `"${vehicle?.location_address ?? ''}"`,
        t.status,
        t.scheduled_date ?? '',
        t.technician_name ?? '',
        `"${t.notes ?? ''}"`,
      ].join(',');
    });
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${projectName.replace(/\s+/g, '-').toLowerCase()}-tasks.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const taskColumns: Column<Task>[] = [
    {
      key: 'id',
      header: 'Task ID',
      sortable: true,
      render: (row) => (
        <span className="font-mono text-xs text-emerald-400 font-medium">{row.id.toUpperCase()}</span>
      ),
    },
    {
      key: 'vehicle_vin',
      header: 'VIN',
      sortable: true,
      render: (row) => <span className="font-mono text-xs text-gray-200">{row.vehicle_vin}</span>,
    },
    {
      key: 'vehicle_make',
      header: 'Vehicle',
      sortable: true,
      render: (row) => (
        <span className="text-xs text-gray-300">
          {[row.vehicle_year, row.vehicle_make, row.vehicle_model].filter(Boolean).join(' ') || '—'}
        </span>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      sortable: true,
      render: (row) => (
        <Badge variant={row.type === 'install' ? 'info' : 'warning'} className="text-[10px]">{row.type}</Badge>
      ),
    },
    {
      key: 'device_type_code',
      header: 'Device',
      sortable: true,
      render: (row) => <span className="text-xs text-gray-300">{row.device_type_code}</span>,
    },
    {
      key: 'technician_name',
      header: 'Technician',
      sortable: true,
      render: (row) => (
        <span className={`text-xs ${row.technician_name ? 'text-gray-300' : 'text-yellow-500 font-medium'}`}>
          {row.technician_name ?? 'Unassigned'}
        </span>
      ),
    },
    {
      key: 'scheduled_date',
      header: 'Scheduled',
      sortable: true,
      render: (row) => (
        <span className="text-xs text-gray-400">
          {row.scheduled_date ? new Date(row.scheduled_date).toLocaleDateString() : '—'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      header: '',
      render: (row) => {
        const isNoShow = row.status === 'no_show';
        const isReassign = row.status === 'assigned' || row.status === 'failed' || isNoShow;
        const isEligibleForNoShow = row.status === 'assigned' || row.status === 'scheduled' || row.status === 'in_progress';
        return (
          <div className="flex items-center gap-2">
            <button
              onClick={(e) => { e.stopPropagation(); setShowAssignSingle(row); }}
              className={`text-[11px] whitespace-nowrap ${isReassign ? 'text-orange-400 hover:text-orange-300' : 'text-emerald-400 hover:text-emerald-300'}`}
            >
              <UserPlus className="w-3.5 h-3.5 inline mr-1" />{isReassign ? 'Re-assign' : 'Assign Tech'}
            </button>
            {isEligibleForNoShow && (
              <button
                onClick={(e) => { e.stopPropagation(); setNoShowTask(row); }}
                className="text-yellow-500 hover:text-yellow-400"
                title="Mark No-Show"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div>
      <PageHeader
        title="Projects & Tasks"
        description={`${filtered.length} projects assigned to your organization`}
      />

      <div className="flex items-center gap-3 mb-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
          <input type="text" placeholder="Search projects..." value={search}
            onChange={(e) => setSearch(e.target.value)} className="input-base w-full pl-9 text-sm" />
        </div>
        <Select
          options={[
            { value: '', label: 'All Statuses' },
            { value: 'active', label: 'Active' },
            { value: 'in_progress', label: 'In Progress' },
            { value: 'completed', label: 'Completed' },
          ]}
          value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-36"
        />
      </div>

      <div className="space-y-2">
        {filtered.map((project) => {
          const pTasks = tasksByProject[project.id] ?? [];
          const expanded = expandedProject === project.id;
          const completed = pTasks.filter((t) => t.status === 'completed').length;
          const failed = pTasks.filter((t) => t.status === 'failed').length;
          const noShows = pTasks.filter((t) => t.status === 'no_show').length;
          const pending = pTasks.filter((t) => t.status === 'pending' || t.status === 'assigned').length;
          const unassignedTechs = pTasks.filter((t) => !t.technician_name).length;

          return (
            <div key={project.id} className="card overflow-hidden">
              <button
                onClick={() => { setExpandedProject(expanded ? null : project.id); setSelectedTaskIds(new Set()); setTaskStatusFilter(''); }}
                className="w-full flex items-center gap-4 px-4 py-3 text-left hover:bg-bg-elevated/50 transition-colors"
              >
                <span className="text-gray-500">
                  {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-gray-100">{project.name}</span>
                    <StatusBadge status={project.status} />
                  </div>
                  <span className="text-xs text-gray-500">{project.customer_name}</span>
                </div>
                <div className="flex items-center gap-4 text-xs text-gray-500">
                  <span>{pTasks.length} tasks</span>
                  <span className="text-emerald-400">{completed} done</span>
                  {failed > 0 && <span className="text-red-400">{failed} failed</span>}
                  {noShows > 0 && <span className="text-amber-400">{noShows} no-show</span>}
                  {pending > 0 && <span className="text-yellow-400">{pending} pending</span>}
                  {unassignedTechs > 0 && <span className="text-orange-400">{unassignedTechs} no tech</span>}
                </div>
              </button>

              {expanded && (
                <div className="border-t border-bg-border bg-bg-primary/50 p-4">
                  {/* Task status pills */}
                  <div className="flex flex-wrap items-center gap-1.5 mb-3">
                    {STATUS_PILLS.map((pill) => {
                      const count = pill.value ? pTasks.filter((t) => t.status === pill.value).length : pTasks.length;
                      const isActive = taskStatusFilter === pill.value;
                      return (
                        <button
                          key={pill.value}
                          onClick={() => setTaskStatusFilter(pill.value)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-all ${
                            isActive && pill.value === 'no_show'
                              ? 'bg-amber-500/15 border-amber-500/30 text-amber-400'
                              : isActive
                              ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                              : 'bg-bg-card border-bg-border text-gray-500 hover:text-gray-300'
                          }`}
                        >
                          {pill.label} <span className="opacity-60">{count}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* CSV Export + Upload Schedule toolbar */}
                  <div className="flex items-center gap-2 mb-3">
                    <Button variant="secondary" size="sm" onClick={() => handleExportCsv(project.id, project.name)}>
                      <Download className="w-3.5 h-3.5" /> Export Tasks CSV
                    </Button>
                    <Button size="sm" onClick={() => { setUploadProjectId(project.id); setShowUploadModal(true); }}>
                      <Upload className="w-3.5 h-3.5" /> Upload Schedule
                    </Button>
                  </div>

                  <DataTable
                    columns={taskColumns}
                    data={getFilteredTasks(project.id)}
                    keyField="id"
                    selectable
                    selectedKeys={selectedTaskIds}
                    onSelectionChange={setSelectedTaskIds}
                    globalFilter
                    emptyMessage="No tasks match your filters"
                    toolbar={(keys) => (
                      <Button size="sm" onClick={() => setShowBulkAssign(true)}>
                        <UserPlus className="w-3.5 h-3.5" /> Assign Technician ({keys.size})
                      </Button>
                    )}
                  />
                </div>
              )}
            </div>
          );
        })}
        {filtered.length === 0 && (
          <Card className="py-12 text-center">
            <p className="text-sm text-gray-500">No projects match your filters</p>
          </Card>
        )}
      </div>

      {/* Bulk assign technician modal */}
      <BulkAssignTechModal
        open={showBulkAssign}
        onClose={() => setShowBulkAssign(false)}
        taskIds={[...selectedTaskIds]}
        technicians={technicians ?? []}
        onAssigned={() => { setShowBulkAssign(false); setSelectedTaskIds(new Set()); refetchTasks(); }}
      />

      {/* Single assign technician modal */}
      {showAssignSingle && (
        <SingleAssignTechModal
          task={showAssignSingle}
          technicians={technicians ?? []}
          onClose={() => setShowAssignSingle(null)}
          onAssigned={() => { setShowAssignSingle(null); refetchTasks(); }}
        />
      )}

      {/* No-Show Modal */}
      {noShowTask && (
        <NoShowModal
          task={noShowTask}
          onClose={() => setNoShowTask(null)}
          onMarked={() => { setNoShowTask(null); refetchTasks(); }}
        />
      )}

      {/* Schedule Upload Modal */}
      {showUploadModal && uploadProjectId && (
        <ScheduleUploadModal
          projectId={uploadProjectId}
          projectName={projects?.find((p) => p.id === uploadProjectId)?.name ?? ''}
          onClose={() => { setShowUploadModal(false); setUploadProjectId(null); }}
          onUploaded={() => { setShowUploadModal(false); setUploadProjectId(null); refetchTasks(); }}
        />
      )}
    </div>
  );
}

// ─── Schedule Upload Modal ───────────────────────────────────────
function ScheduleUploadModal({ projectId, projectName, onClose, onUploaded }: {
  projectId: string; projectName: string; onClose: () => void; onUploaded: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string[][] | null>(null);
  const [headers, setHeaders] = useState<string[]>([]);
  const [parseError, setParseError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const { mutate, loading, error } = useMutation('post', '/vendor/schedule/upload');

  const expectedHeaders = ['task_id', 'technician_name', 'scheduled_date', 'scheduled_time', 'notes'];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setParseError('');

    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      const lines = text.trim().split('\n').map((l) => l.trim()).filter(Boolean);
      if (lines.length < 2) {
        setParseError('CSV must have a header row and at least one data row.');
        return;
      }
      const hdrs = lines[0].split(',').map((h) => h.trim().toLowerCase().replace(/"/g, ''));
      setHeaders(hdrs);

      // Validate required headers
      const missing = ['task_id', 'technician_name', 'scheduled_date'].filter((h) => !hdrs.includes(h));
      if (missing.length > 0) {
        setParseError(`Missing required columns: ${missing.join(', ')}`);
        return;
      }

      const dataRows = lines.slice(1, 6).map((l) => l.split(',').map((v) => v.trim().replace(/"/g, '')));
      setPreview(dataRows);
    };
    reader.readAsText(f);
  };

  const handleUpload = async () => {
    const result = await mutate({ project_id: projectId, file_name: file?.name });
    if (result) onUploaded();
  };

  const handleDownloadTemplate = () => {
    const header = expectedHeaders.join(',');
    const example = 'TSK-0001,Carlos Martinez,2025-04-15,09:00,Morning slot';
    const csv = `${header}\n${example}\n`;
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `schedule-template-${projectName.replace(/\s+/g, '-').toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Modal open onClose={onClose} title="Upload Schedule"
      description={`Upload technician schedules for: ${projectName}`}
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button loading={loading} disabled={!file || !!parseError} onClick={handleUpload}>
          <Upload className="w-3.5 h-3.5" /> Upload & Apply
        </Button>
      </>}
    >
      {error && <div className="mb-4 p-3 rounded-button bg-error-muted border border-error/30 text-error text-sm">{error}</div>}

      <div className="space-y-4">
        <div className="p-3 bg-bg-elevated rounded-card border border-bg-border">
          <p className="text-xs text-gray-400 mb-2">
            Upload a CSV with scheduling assignments. Required columns:
          </p>
          <div className="flex flex-wrap gap-1.5 mb-3">
            <Badge variant="info" className="text-[10px]">task_id</Badge>
            <Badge variant="info" className="text-[10px]">technician_name</Badge>
            <Badge variant="info" className="text-[10px]">scheduled_date</Badge>
            <Badge variant="default" className="text-[10px]">scheduled_time (optional)</Badge>
            <Badge variant="default" className="text-[10px]">notes (optional)</Badge>
          </div>
          <Button variant="secondary" size="sm" onClick={handleDownloadTemplate}>
            <FileSpreadsheet className="w-3.5 h-3.5" /> Download Template
          </Button>
        </div>

        <div>
          <label className="block text-sm text-gray-300 mb-1.5">CSV File</label>
          <input
            ref={fileRef}
            type="file"
            accept=".csv"
            onChange={handleFileChange}
            className="block w-full text-sm text-gray-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-button file:border file:border-bg-border file:text-xs file:font-medium file:bg-bg-card file:text-gray-300 hover:file:bg-bg-elevated cursor-pointer"
          />
        </div>

        {parseError && (
          <div className="flex items-start gap-2 p-3 rounded-button bg-error-muted border border-error/30 text-error text-sm">
            <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
            {parseError}
          </div>
        )}

        {preview && !parseError && (
          <div>
            <p className="text-xs text-gray-400 mb-2">Preview (first {preview.length} rows):</p>
            <div className="overflow-x-auto rounded-card border border-bg-border">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-bg-elevated">
                    {headers.map((h) => (
                      <th key={h} className="px-3 py-1.5 text-left text-gray-400 font-medium">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {preview.map((row, i) => (
                    <tr key={i} className="border-t border-bg-border">
                      {row.map((cell, j) => (
                        <td key={j} className="px-3 py-1.5 text-gray-300">{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-[11px] text-gray-500 mt-2">
              Schedules will be applied to all matching tasks in this project and will be visible to the Project Manager.
            </p>
          </div>
        )}
      </div>
    </Modal>
  );
}

// ─── Bulk Assign Technician Modal ────────────────────────────────
function BulkAssignTechModal({ open, onClose, taskIds, technicians, onAssigned }: {
  open: boolean; onClose: () => void; taskIds: string[]; technicians: Technician[]; onAssigned: () => void;
}) {
  const [techId, setTechId] = useState('');
  const { mutate, loading, error } = useMutation('post', '/vendor/tasks/bulk-assign-tech');

  const handleAssign = async () => {
    const result = await mutate({ task_ids: taskIds, technician_id: techId });
    if (result) onAssigned();
  };

  return (
    <Modal open={open} onClose={onClose} title={`Assign Technician to ${taskIds.length} Tasks`}
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button loading={loading} disabled={!techId} onClick={handleAssign}>Assign</Button>
      </>}
    >
      {error && <div className="mb-4 p-3 rounded-button bg-error-muted border border-error/30 text-error text-sm">{error}</div>}
      <Select
        label="Technician"
        options={[
          { value: '', label: 'Select technician...' },
          ...technicians.filter((t) => t.is_active).map((t) => ({ value: t.id, label: t.name })),
        ]}
        required
        value={techId}
        onChange={(e) => setTechId(e.target.value)}
      />
      <div className="mt-3 p-3 bg-info-muted rounded-button text-info text-xs">
        {taskIds.length} task{taskIds.length !== 1 ? 's' : ''} will be assigned to this technician.
      </div>
    </Modal>
  );
}

// ─── Single Assign Technician Modal ──────────────────────────────
function SingleAssignTechModal({ task, technicians, onClose, onAssigned }: {
  task: Task; technicians: Technician[]; onClose: () => void; onAssigned: () => void;
}) {
  const [techId, setTechId] = useState('');
  const { mutate, loading, error } = useMutation('post', '/vendor/tasks/bulk-assign-tech');
  const isReassign = task.status === 'assigned' || task.status === 'failed' || task.status === 'no_show';

  const handleAssign = async () => {
    const result = await mutate({ task_ids: [task.id], technician_id: techId });
    if (result) onAssigned();
  };

  return (
    <Modal open onClose={onClose} title={isReassign ? 'Re-assign Technician' : 'Assign Technician'}
      description={`${task.vehicle_vin} — ${task.device_type_code} (${task.type})`}
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button loading={loading} disabled={!techId} onClick={handleAssign}>{isReassign ? 'Re-assign' : 'Assign'}</Button>
      </>}
    >
      {error && <div className="mb-4 p-3 rounded-button bg-error-muted border border-error/30 text-error text-sm">{error}</div>}
      {task.technician_name && (
        <div className="mb-3 p-2 bg-bg-elevated rounded-button text-xs text-gray-400">
          Currently assigned to: <span className="text-gray-200 font-medium">{task.technician_name}</span>
        </div>
      )}
      <Select
        label="Technician"
        options={[
          { value: '', label: 'Select technician...' },
          ...technicians.filter((t) => t.is_active).map((t) => ({ value: t.id, label: t.name })),
        ]}
        required
        value={techId}
        onChange={(e) => setTechId(e.target.value)}
      />
    </Modal>
  );
}
