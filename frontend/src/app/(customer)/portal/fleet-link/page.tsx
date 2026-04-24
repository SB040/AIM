'use client';

import { useState } from 'react';
import { Link2, Truck } from 'lucide-react';
import { PageHeader } from '@/components/layout';
import { Card, Button, Input, Badge } from '@/components/ui';
import { useApi, useMutation } from '@/lib/hooks/use-api';

interface FleetVehicle {
  vin: string; make?: string; model?: string; year?: number;
  license_plate?: string; location_name?: string; fleet_external_id?: string;
}

export default function FleetLinkPage() {
  const [customerId, setCustomerId] = useState('');
  const [projectId, setProjectId] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const { data: vehicles, refetch } = useApi<FleetVehicle[]>(
    customerId ? `/fleet-app/customers/${customerId}/vehicles` : '/fleet-app/customers/00000000-0000-0000-0000-000000000000/vehicles',
    undefined, [customerId],
  );
  const { mutate: link, loading: linking, error: linkError } =
    useMutation<{ vins: string[] }, { linked: number; skipped: number }>(
      'post', projectId ? `/fleet-app/projects/${projectId}/link` : '/fleet-app/projects/x/link',
    );

  const toggle = (vin: string) => {
    const next = new Set(selected);
    next.has(vin) ? next.delete(vin) : next.add(vin);
    setSelected(next);
  };

  const submit = async () => {
    if (!projectId || selected.size === 0) return;
    const result = await link({ vins: Array.from(selected) });
    if (result) {
      alert(`Linked ${result.linked} vehicle(s). Skipped ${result.skipped}.`);
      setSelected(new Set());
    }
  };

  return (
    <div>
      <PageHeader title="Link from My Fleet"
        description="Pull vehicles from the Motive Fleet App and attach them to a project." />

      <Card className="mb-4">
        <div className="grid grid-cols-2 gap-3">
          <Input label="Your customer ID" value={customerId}
            onChange={(e) => { setCustomerId(e.target.value); refetch(); }} />
          <Input label="Target project ID" value={projectId}
            onChange={(e) => setProjectId(e.target.value)} />
        </div>
      </Card>

      <Card padding={false}>
        <div className="flex items-center justify-between px-4 py-2 border-b border-[var(--border-subtle)]">
          <div className="text-sm font-semibold">My Fleet vehicles</div>
          <Button disabled={selected.size === 0 || !projectId} loading={linking} onClick={submit}>
            <Link2 className="w-4 h-4" /> Link {selected.size} to project
          </Button>
        </div>
        {linkError && <div className="p-3 text-error text-sm">{linkError}</div>}
        <div className="divide-y divide-[var(--border-subtle)]">
          {!vehicles?.length ? (
            <div className="p-10 text-center">
              <Truck className="w-10 h-10 mx-auto mb-2 text-gray-600" />
              <div className="text-sm text-gray-500">No fleet vehicles pulled yet</div>
              <div className="text-xs text-gray-600 mt-1">Ops can run a sync from the internal side</div>
            </div>
          ) : vehicles.map(v => (
            <label key={v.vin} className="flex items-center gap-3 p-3 cursor-pointer hover:bg-[rgba(255,255,255,0.02)]">
              <input type="checkbox" checked={selected.has(v.vin)} onChange={() => toggle(v.vin)} />
              <div className="flex-1 min-w-0">
                <div className="font-mono text-xs">{v.vin}</div>
                <div className="text-sm">{[v.year, v.make, v.model].filter(Boolean).join(' ')}</div>
                <div className="text-xs text-gray-500">{v.location_name ?? ''}</div>
              </div>
              {v.fleet_external_id && <Badge variant="default">#{v.fleet_external_id}</Badge>}
            </label>
          ))}
        </div>
      </Card>
    </div>
  );
}
