'use client';

import { useState } from 'react';
import { Upload, Download, Calendar } from 'lucide-react';
import { PageHeader } from '@/components/layout';
import { Button, Card, DataTable, StatusBadge, Badge, Modal } from '@/components/ui';
import { useApi } from '@/lib/hooks/use-api';
import { api } from '@/lib/api/client';
import { downloadCsvTemplate, type CsvColumnDef } from '@/lib/utils/csv';
import type { Task } from '@/types';

const scheduleColumns: CsvColumnDef[] = [
  { name: 'task_id', required: true, desc: 'Task ID' },
  { name: 'technician_name', required: true, desc: 'Technician name' },
  { name: 'scheduled_date', required: true, desc: 'Scheduled date (YYYY-MM-DD)' },
  { name: 'notes', required: false, desc: 'Notes' },
];

export default function VendorSchedulePage() {
  const [showUpload, setShowUpload] = useState(false);
  const { data: tasks, loading, refetch } = useApi<Task[]>('/vendor/tasks', {
    status: 'scheduled',
    sort_by: 'scheduled_date',
    sort_order: 'asc',
    limit: 100,
  });

  // Group tasks by date
  const tasksByDate = (tasks ?? []).reduce<Record<string, Task[]>>((acc, task) => {
    const date = task.scheduled_date
      ? new Date(task.scheduled_date).toLocaleDateString()
      : 'Unscheduled';
    (acc[date] ??= []).push(task);
    return acc;
  }, {});

  const handleDownloadTemplate = () => {
    downloadCsvTemplate(scheduleColumns, 'schedule-template.csv');
  };

  return (
    <div>
      <PageHeader
        title="Schedule"
        description="Manage installation schedule and upload assignments"
        action={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={handleDownloadTemplate}>
              <Download className="w-4 h-4" /> Download Template
            </Button>
            <Button onClick={() => setShowUpload(true)}>
              <Upload className="w-4 h-4" /> Upload Schedule
            </Button>
          </div>
        }
      />

      {loading ? (
        <Card className="animate-pulse"><div className="h-48" /></Card>
      ) : Object.keys(tasksByDate).length === 0 ? (
        <Card className="py-16 text-center">
          <Calendar className="w-10 h-10 text-gray-600 mx-auto mb-3" />
          <p className="text-gray-400">No scheduled tasks</p>
          <p className="text-sm text-gray-600 mt-1">Upload a schedule CSV to assign dates and technicians</p>
        </Card>
      ) : (
        <div className="space-y-6">
          {Object.entries(tasksByDate).map(([date, dateTasks]) => (
            <div key={date}>
              <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-2">
                <Calendar className="w-4 h-4" />
                {date}
                <span className="text-xs text-gray-600">({dateTasks.length} tasks)</span>
              </h3>
              <div className="space-y-2">
                {dateTasks.map((task) => (
                  <Card key={task.id} padding={false} className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <span className="font-mono text-xs text-gray-200">{task.vehicle_vin}</span>
                        <Badge variant={task.type === 'install' ? 'info' : 'warning'}>{task.type}</Badge>
                        <span className="text-xs text-gray-400">{task.device_type_code}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-sm text-gray-300">{task.technician_name ?? 'Unassigned'}</span>
                        <StatusBadge status={task.status} />
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <UploadScheduleModal
        open={showUpload}
        onClose={() => setShowUpload(false)}
        onUploaded={() => { setShowUpload(false); refetch(); }}
      />
    </div>
  );
}

function UploadScheduleModal({ open, onClose, onUploaded }: { open: boolean; onClose: () => void; onUploaded: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ updated: number; errors: string[] } | null>(null);

  const handleUpload = async () => {
    if (!file) return;
    setUploading(true);
    setError(null);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await api.upload<{ updated: number; errors: string[] }>('/vendor/schedule/upload', formData);
      setResult(res.data);
      if (res.data.errors.length === 0) {
        setTimeout(onUploaded, 1500);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Upload Schedule CSV" description="CSV with columns: task_id, technician_id, scheduled_date" footer={
      <><Button variant="secondary" onClick={onClose}>Cancel</Button>
      <Button loading={uploading} disabled={!file} onClick={handleUpload}>Upload</Button></>
    }>
      {error && <div className="mb-4 p-3 rounded-button bg-error-muted border border-error/30 text-error text-sm">{error}</div>}

      {result && (
        <div className={`mb-4 p-3 rounded-button text-sm ${result.errors.length > 0 ? 'bg-warning-muted text-warning' : 'bg-success-muted text-success'}`}>
          <p>{result.updated} tasks updated successfully</p>
          {result.errors.map((e, i) => <p key={i} className="text-xs mt-1">{e}</p>)}
        </div>
      )}

      <div className="border-2 border-dashed border-bg-border rounded-card p-8 text-center">
        <input type="file" accept=".csv" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="hidden" id="schedule-upload" />
        <label htmlFor="schedule-upload" className="cursor-pointer">
          <Upload className="w-8 h-8 text-gray-500 mx-auto mb-2" />
          <p className="text-sm text-gray-300">{file ? file.name : 'Click to select a CSV file'}</p>
        </label>
      </div>
    </Modal>
  );
}
