'use client';

import { useState } from 'react';
import { Camera } from 'lucide-react';
import { PageHeader } from '@/components/layout';
import { Card, Button, Input } from '@/components/ui';
import { useApi, useMutation } from '@/lib/hooks/use-api';

export default function SnapshotsPage() {
  const [projectId, setProjectId] = useState('');
  const { data, refetch } = useApi<any[]>(
    projectId ? `/projects/${projectId}/snapshots` : '/projects/00000000-0000-0000-0000-000000000000/snapshots',
    undefined, [projectId],
  );
  const { mutate, loading, error } = useMutation('post', projectId ? `/projects/${projectId}/snapshots` : '/projects/x/snapshots');

  return (
    <div>
      <PageHeader title="Completion Snapshots" description="Immutable project closeout artifacts." />
      <Card className="mb-4">
        <div className="flex items-end gap-2">
          <Input label="Project ID" value={projectId} onChange={(e) => setProjectId(e.target.value)}
            placeholder="UUID of the project to snapshot" />
          <Button loading={loading} disabled={!projectId}
            onClick={async () => { const r = await mutate(); if (r) refetch(); }}>
            <Camera className="w-4 h-4" /> Generate
          </Button>
        </div>
        {error && <div className="text-error text-sm mt-2">{error}</div>}
      </Card>

      <Card padding={false}>
        <div className="divide-y divide-[var(--border-subtle)]">
          {!data?.length ? (
            <div className="p-6 text-sm text-gray-500">
              {projectId ? 'No snapshots yet for this project' : 'Enter a project ID above'}
            </div>
          ) : data.map(s => (
            <div key={s.id} className="p-4 flex items-center justify-between">
              <div>
                <div className="font-mono text-xs text-gray-500">{s.id}</div>
                <div className="text-sm mt-1">
                  {s.completed_tasks}/{s.total_tasks} tasks · {s.total_vehicles} vehicles · ${(s.total_cost_cents / 100).toFixed(2)}
                </div>
                <div className="text-[11px] text-gray-500 mt-1">
                  Generated {new Date(s.generated_at).toLocaleString()}
                </div>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
