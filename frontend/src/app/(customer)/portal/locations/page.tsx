'use client';

import { useState } from 'react';
import { Plus, MapPin, Clock, CheckCircle, XCircle } from 'lucide-react';
import { PageHeader } from '@/components/layout';
import { Button, Card, Badge, Pagination, Modal, Input, Select } from '@/components/ui';
import { usePaginatedApi, useMutation, useApi } from '@/lib/hooks/use-api';
import type { Vehicle } from '@/types';

interface LocationRequest {
  id: string;
  vehicle_id: string;
  vehicle_vin: string;
  new_address: string;
  new_city: string;
  new_state: string;
  new_zip: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
  resolved_at?: string;
}

const STATUS_ICONS = {
  pending: Clock,
  approved: CheckCircle,
  rejected: XCircle,
};

const STATUS_COLORS: Record<string, 'warning' | 'success' | 'error'> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'error',
};

export default function CustomerLocationsPage() {
  const [showCreate, setShowCreate] = useState(false);

  const {
    data: requests,
    loading,
    page,
    totalPages,
    total,
    limit,
    setPage,
    refetch,
  } = usePaginatedApi<LocationRequest>('/portal/location-requests', { sort_by: 'created_at', sort_order: 'desc' });

  return (
    <div>
      <PageHeader
        title="Location Change Requests"
        description="Request vehicle location updates"
        action={
          <Button onClick={() => setShowCreate(true)}>
            <Plus className="w-4 h-4" /> New Request
          </Button>
        }
      />

      {loading ? (
        <Card className="animate-pulse"><div className="h-48" /></Card>
      ) : requests.length === 0 ? (
        <Card className="py-16 text-center">
          <MapPin className="w-10 h-10 text-gray-600 mx-auto mb-3" />
          <p className="text-gray-400">No location change requests</p>
          <p className="text-sm text-gray-600 mt-1">Submit a request if a vehicle has moved to a new location</p>
        </Card>
      ) : (
        <div className="space-y-3">
          {requests.map((req) => {
            const StatusIcon = STATUS_ICONS[req.status];
            return (
              <Card key={req.id} padding={false} className="p-4">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-mono text-xs text-gray-200">{req.vehicle_vin}</span>
                      <Badge variant={STATUS_COLORS[req.status]}>
                        <StatusIcon className="w-3 h-3 mr-1" />
                        {req.status}
                      </Badge>
                    </div>
                    <p className="text-sm text-gray-300">
                      <MapPin className="w-3 h-3 inline mr-1" />
                      {req.new_address}, {req.new_city}, {req.new_state} {req.new_zip}
                    </p>
                    <p className="text-xs text-gray-500 mt-1">Reason: {req.reason}</p>
                  </div>
                  <span className="text-xs text-gray-500">
                    {new Date(req.created_at).toLocaleDateString()}
                  </span>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Pagination page={page} totalPages={totalPages} total={total} limit={limit} onPageChange={setPage} />

      <CreateLocationRequestModal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        onCreated={() => { setShowCreate(false); refetch(); }}
      />
    </div>
  );
}

function CreateLocationRequestModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const [form, setForm] = useState({
    vehicle_id: '',
    new_address: '',
    new_city: '',
    new_state: '',
    new_zip: '',
    reason: '',
  });

  const { data: vehicles } = useApi<Vehicle[]>('/portal/vehicles', { limit: 500 });
  const { mutate, loading, error } = useMutation('post', '/portal/location-requests');

  const vehicleOptions = (vehicles ?? []).map((v) => ({
    value: v.id,
    label: `${v.vin} — ${[v.year, v.make, v.model].filter(Boolean).join(' ')}`,
  }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = await mutate(form);
    if (result) {
      setForm({ vehicle_id: '', new_address: '', new_city: '', new_state: '', new_zip: '', reason: '' });
      onCreated();
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Request Location Change" footer={
      <><Button variant="secondary" onClick={onClose}>Cancel</Button>
      <Button loading={loading} onClick={() => (document.getElementById('loc-form') as HTMLFormElement)?.requestSubmit()}>Submit Request</Button></>
    }>
      <form id="loc-form" onSubmit={handleSubmit} className="space-y-4">
        {error && <div className="p-3 rounded-button bg-error-muted border border-error/30 text-error text-sm">{error}</div>}
        <Select label="Vehicle" options={vehicleOptions} required value={form.vehicle_id} onChange={(e) => setForm({ ...form, vehicle_id: e.target.value })} placeholder="Select a vehicle" />
        <Input label="New Address" required value={form.new_address} onChange={(e) => setForm({ ...form, new_address: e.target.value })} />
        <div className="grid grid-cols-3 gap-4">
          <Input label="City" required value={form.new_city} onChange={(e) => setForm({ ...form, new_city: e.target.value })} />
          <Input label="State" required value={form.new_state} onChange={(e) => setForm({ ...form, new_state: e.target.value })} />
          <Input label="ZIP" required value={form.new_zip} onChange={(e) => setForm({ ...form, new_zip: e.target.value })} />
        </div>
        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-gray-300">Reason</label>
          <textarea
            className="input-base w-full h-16 resize-none"
            required
            value={form.reason}
            onChange={(e) => setForm({ ...form, reason: e.target.value })}
            placeholder="Why does this vehicle need to be relocated?"
          />
        </div>
      </form>
    </Modal>
  );
}
