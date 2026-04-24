'use client';

import { useParams } from 'next/navigation';
import { PageHeader } from '@/components/layout';
import { Card, Badge } from '@/components/ui';
import { useApi } from '@/lib/hooks/use-api';

interface InvoiceDetail {
  billing_summary_id: string;
  project_name: string; vendor_name: string;
  status: string; currency: string;
  total_amount_cents: string | number;
  coupa_po_number: string | null; coupa_invoice_number: string | null;
  coupa_paid_at: string | null;
  lines: Array<{
    line_type: string; description: string;
    vehicle_vin: string | null; device_serial: string | null;
    quantity: number; unit_cost_cents: number;
    line_total_cents: number; currency: string;
  }>;
}

export default function InvoiceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading } = useApi<InvoiceDetail>(`/customer/invoices/${id}`);

  if (loading || !data) return <div className="p-6 text-sm text-gray-500">Loading…</div>;

  const total = Number(data.total_amount_cents) / 100;

  return (
    <div>
      <PageHeader title={`Invoice · ${data.project_name}`}
        description={`Vendor: ${data.vendor_name}`} />

      <Card className="mb-4">
        <div className="flex items-center justify-between">
          <div>
            <Badge variant={data.status === 'paid' ? 'success' : 'info'}>{data.status}</Badge>
            {data.coupa_po_number && <span className="text-xs text-gray-400 ml-2">PO {data.coupa_po_number}</span>}
            {data.coupa_invoice_number && <span className="text-xs text-gray-400 ml-2">INV {data.coupa_invoice_number}</span>}
          </div>
          <div className="text-xl font-mono">{data.currency} {total.toFixed(2)}</div>
        </div>
      </Card>

      <Card padding={false}>
        <div className="px-4 py-2 text-sm font-semibold border-b border-[var(--border-subtle)]">Line items</div>
        <table className="w-full text-xs">
          <thead>
            <tr className="text-left text-gray-500">
              <th className="px-4 py-2">Type</th>
              <th className="px-4 py-2">Description</th>
              <th className="px-4 py-2">VIN</th>
              <th className="px-4 py-2">Device</th>
              <th className="px-4 py-2 text-right">Qty</th>
              <th className="px-4 py-2 text-right">Unit</th>
              <th className="px-4 py-2 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {data.lines.map((l, i) => (
              <tr key={i}>
                <td className="px-4 py-2 font-mono">{l.line_type}</td>
                <td className="px-4 py-2">{l.description}</td>
                <td className="px-4 py-2 font-mono">{l.vehicle_vin ?? '—'}</td>
                <td className="px-4 py-2 font-mono">{l.device_serial ?? '—'}</td>
                <td className="px-4 py-2 text-right">{l.quantity}</td>
                <td className="px-4 py-2 text-right font-mono">{(l.unit_cost_cents/100).toFixed(2)}</td>
                <td className="px-4 py-2 text-right font-mono">{(l.line_total_cents/100).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
