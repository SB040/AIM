'use client';

import { PageHeader } from '@/components/layout';
import { Card, Badge } from '@/components/ui';
import { useApi } from '@/lib/hooks/use-api';

interface AssignedVendor {
  vendor_id: string;
  vendor_name: string;
  region?: string;
  project_name: string;
  task_count: number;
  completed_count: number;
}

export default function CustomerVendorsPage() {
  const { data: vendors, loading } = useApi<AssignedVendor[]>('/portal/vendors');

  return (
    <div>
      <PageHeader title="Vendors" description="Vendors working on your installations" />

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i} className="animate-pulse"><div className="h-24" /></Card>
          ))}
        </div>
      ) : (vendors ?? []).length === 0 ? (
        <Card className="py-16 text-center">
          <p className="text-gray-500">No vendors assigned to your projects yet</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(vendors ?? []).map((v) => {
            const pct = v.task_count > 0 ? Math.round((v.completed_count / v.task_count) * 100) : 0;
            return (
              <Card key={`${v.vendor_id}-${v.project_name}`}>
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <h4 className="font-semibold text-gray-100">{v.vendor_name}</h4>
                    <p className="text-xs text-gray-500">{v.project_name}</p>
                  </div>
                  {v.region && <Badge>{v.region}</Badge>}
                </div>

                <div className="h-1.5 bg-bg-border rounded-full overflow-hidden mb-2">
                  <div className="h-full bg-success rounded-full" style={{ width: `${pct}%` }} />
                </div>

                <div className="flex justify-between text-xs text-gray-400">
                  <span>{v.completed_count}/{v.task_count} tasks</span>
                  <span>{pct}% complete</span>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
