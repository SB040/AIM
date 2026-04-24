'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Plus, DollarSign, Users } from 'lucide-react';
import { PageHeader } from '@/components/layout';
import { Card, Button, Badge, DataTable, Modal, Input, Select } from '@/components/ui';
import { useApi, useMutation } from '@/lib/hooks/use-api';
import { formatCents } from '@/lib/auth/helpers';
import type { Vendor, VendorPricing, Technician } from '@/types';

const DEVICE_TYPE_OPTIONS = [
  { value: 'GPS_TRACKER', label: 'GPS Tracker' },
  { value: 'DASHCAM', label: 'Dashcam' },
  { value: 'ELD', label: 'ELD' },
  { value: 'ASSET_TRACKER', label: 'Asset Tracker' },
  { value: 'TEMP_SENSOR', label: 'Temperature Sensor' },
];

type TabKey = 'details' | 'technicians';

export default function VendorDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabKey>('details');
  const [showPricing, setShowPricing] = useState(false);

  const { data: vendor, loading } = useApi<Vendor>(`/vendors/${id}`);
  const { data: pricing, refetch: refetchPricing } = useApi<VendorPricing[]>(`/vendors/${id}/pricing`);
  const { data: technicians } = useApi<Technician[]>(`/vendors/${id}/technicians`);

  if (loading || !vendor) {
    return <div><PageHeader title="Loading..." /><Card className="animate-pulse"><div className="h-48" /></Card></div>;
  }

  const tabs: { key: TabKey; label: string; count?: number }[] = [
    { key: 'details', label: 'Details & Pricing' },
    { key: 'technicians', label: 'Technicians', count: (technicians ?? []).length },
  ];

  return (
    <div>
      <PageHeader
        title={vendor.name}
        breadcrumbs={[{ label: 'Vendors', href: '/dashboard/vendors' }, { label: vendor.name }]}
        action={
          <Button variant="ghost" onClick={() => router.back()}>
            <ArrowLeft className="w-4 h-4" /> Back
          </Button>
        }
      />

      {/* Tabs */}
      <div className="flex items-center gap-1 mb-4 border-b border-bg-border">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              activeTab === tab.key
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-gray-400 hover:text-gray-200'
            }`}
          >
            {tab.label}
            {tab.count !== undefined && (
              <span className="ml-1.5 px-1.5 py-0.5 bg-bg-elevated rounded text-xs">{tab.count}</span>
            )}
          </button>
        ))}
      </div>

      {activeTab === 'details' && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
            <Card className="lg:col-span-2">
              <h3 className="text-lg font-semibold text-gray-100 mb-4">Vendor Details</h3>
              <dl className="grid grid-cols-2 gap-4 text-sm">
                <div><dt className="text-gray-500">Name</dt><dd className="text-gray-200">{vendor.name}</dd></div>
                <div><dt className="text-gray-500">Status</dt><dd><Badge variant={vendor.is_active ? 'success' : 'error'}>{vendor.is_active ? 'Active' : 'Inactive'}</Badge></dd></div>
                <div><dt className="text-gray-500">Contact</dt><dd className="text-gray-200">{vendor.contact_name ?? '—'}</dd></div>
                <div><dt className="text-gray-500">Email</dt><dd className="text-gray-200">{vendor.contact_email ?? '—'}</dd></div>
                <div><dt className="text-gray-500">Phone</dt><dd className="text-gray-200">{vendor.contact_phone ?? '—'}</dd></div>
                <div><dt className="text-gray-500">Region</dt><dd className="text-gray-200">{vendor.region ?? '—'}</dd></div>
              </dl>
            </Card>
          </div>

          <div className="flex items-center justify-between mb-3">
            <h3 className="text-lg font-semibold text-gray-100 flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-motive-cyan" /> Pricing
            </h3>
            <Button onClick={() => setShowPricing(true)}><Plus className="w-4 h-4" /> Add Pricing</Button>
          </div>

          <DataTable
            columns={[
              { key: 'device_type_code', header: 'Device Type', sortable: true, render: (row: VendorPricing) => <span className="text-sm font-medium text-gray-200">{row.device_type_code}</span> },
              { key: 'install_cost_cents', header: 'Install Cost', sortable: true, render: (row: VendorPricing) => <span className="text-sm text-gray-300">{formatCents(row.install_cost_cents)}</span> },
              { key: 'uninstall_cost_cents', header: 'Uninstall Cost', sortable: true, render: (row: VendorPricing) => <span className="text-sm text-gray-300">{formatCents(row.uninstall_cost_cents)}</span> },
              { key: 'no_show_cost_cents', header: 'No-Show Cost', sortable: true, render: (row: VendorPricing) => <span className="text-sm text-gray-300">{formatCents(row.no_show_cost_cents)}</span> },
              { key: 'effective_from', header: 'Effective', render: (row: VendorPricing) => (
                <span className="text-xs text-gray-400">
                  {new Date(row.effective_from).toLocaleDateString()}
                  {row.effective_to ? ` — ${new Date(row.effective_to).toLocaleDateString()}` : ' — Present'}
                </span>
              )},
            ]}
            data={pricing ?? []}
            keyField="id"
            emptyMessage="No pricing configured"
          />
        </>
      )}

      {activeTab === 'technicians' && (
        <DataTable
          columns={[
            { key: 'name', header: 'Name', sortable: true, render: (row: Technician) => <span className="text-sm font-medium text-gray-100">{row.name}</span> },
            { key: 'email', header: 'Email', sortable: true, render: (row: Technician) => <span className="text-sm text-gray-400">{row.email ?? '—'}</span> },
            { key: 'phone', header: 'Phone', render: (row: Technician) => <span className="text-sm text-gray-400">{row.phone ?? '—'}</span> },
            { key: 'is_active', header: 'Status', sortable: true, render: (row: Technician) => (
              <Badge variant={row.is_active ? 'success' : 'error'}>{row.is_active ? 'Active' : 'Inactive'}</Badge>
            )},
            { key: 'created_at', header: 'Added', sortable: true, render: (row: Technician) => (
              <span className="text-xs text-gray-500">{new Date(row.created_at).toLocaleDateString()}</span>
            )},
          ]}
          data={technicians ?? []}
          keyField="id"
          globalFilter
          emptyMessage="No technicians for this vendor"
        />
      )}

      <AddPricingModal
        open={showPricing}
        onClose={() => setShowPricing(false)}
        vendorId={id}
        onCreated={() => { setShowPricing(false); refetchPricing(); }}
      />
    </div>
  );
}

function AddPricingModal({ open, onClose, vendorId, onCreated }: { open: boolean; onClose: () => void; vendorId: string; onCreated: () => void }) {
  const [form, setForm] = useState({
    device_type_code: 'GPS_TRACKER',
    install_cost_cents: '',
    uninstall_cost_cents: '',
    no_show_cost_cents: '',
    effective_from: new Date().toISOString().split('T')[0],
  });

  const { mutate, loading, error } = useMutation('post', `/vendors/${vendorId}/pricing`);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = await mutate({
      ...form,
      install_cost_cents: Math.round(parseFloat(form.install_cost_cents) * 100),
      uninstall_cost_cents: Math.round(parseFloat(form.uninstall_cost_cents) * 100),
      no_show_cost_cents: Math.round(parseFloat(form.no_show_cost_cents) * 100),
    });
    if (result) onCreated();
  };

  return (
    <Modal open={open} onClose={onClose} title="Add Pricing" footer={
      <><Button variant="secondary" onClick={onClose}>Cancel</Button>
      <Button loading={loading} onClick={() => (document.getElementById('pricing-form') as HTMLFormElement)?.requestSubmit()}>Save Pricing</Button></>
    }>
      <form id="pricing-form" onSubmit={handleSubmit} className="space-y-4">
        {error && <div className="p-3 rounded-button bg-error-muted border border-error/30 text-error text-sm">{error}</div>}
        <Select label="Device Type" options={DEVICE_TYPE_OPTIONS} value={form.device_type_code} onChange={(e) => setForm({ ...form, device_type_code: e.target.value })} />
        <div className="grid grid-cols-3 gap-4">
          <Input label="Install ($)" type="number" step="0.01" required value={form.install_cost_cents} onChange={(e) => setForm({ ...form, install_cost_cents: e.target.value })} />
          <Input label="Uninstall ($)" type="number" step="0.01" required value={form.uninstall_cost_cents} onChange={(e) => setForm({ ...form, uninstall_cost_cents: e.target.value })} />
          <Input label="No-Show ($)" type="number" step="0.01" required value={form.no_show_cost_cents} onChange={(e) => setForm({ ...form, no_show_cost_cents: e.target.value })} />
        </div>
        <Input label="Effective From" type="date" required value={form.effective_from} onChange={(e) => setForm({ ...form, effective_from: e.target.value })} />
      </form>
    </Modal>
  );
}
