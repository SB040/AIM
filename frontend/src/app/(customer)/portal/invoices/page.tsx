'use client';

import Link from 'next/link';
import { Receipt } from 'lucide-react';
import { PageHeader } from '@/components/layout';
import { Card, Badge } from '@/components/ui';
import { usePaginatedApi } from '@/lib/hooks/use-api';

interface InvoiceRow {
  billing_summary_id: string;
  project_name: string;
  vendor_name: string;
  status: string;
  total_amount_cents: string | number;
  currency: string;
  coupa_po_number: string | null;
  coupa_invoice_number: string | null;
  submitted_at: string | null;
  approved_at: string | null;
  coupa_paid_at: string | null;
}

export default function InvoicesPage() {
  const { data, loading } = usePaginatedApi<InvoiceRow>('/customer/invoices');
  return (
    <div>
      <PageHeader title="Invoices" description="Approved invoices for your projects." />

      <Card padding={false}>
        {loading ? (
          <div className="p-6 text-sm text-gray-500">Loading…</div>
        ) : !data.length ? (
          <div className="p-10 text-center">
            <Receipt className="w-10 h-10 mx-auto mb-2 text-gray-600" />
            <div className="text-sm text-gray-500">No invoices yet</div>
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {data.map((inv) => {
              const amount = Number(inv.total_amount_cents ?? 0) / 100;
              return (
                <Link key={inv.billing_summary_id} href={`/portal/invoices/${inv.billing_summary_id}`}
                  className="block p-4 hover:bg-[rgba(255,255,255,0.02)]">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge variant={inv.status === 'paid' ? 'success' : 'info'}>{inv.status}</Badge>
                        <span className="text-sm font-medium">{inv.project_name}</span>
                      </div>
                      <div className="text-xs text-gray-500 mt-1">
                        Vendor {inv.vendor_name}
                        {inv.coupa_po_number && ` · PO ${inv.coupa_po_number}`}
                        {inv.coupa_invoice_number && ` · INV ${inv.coupa_invoice_number}`}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-mono">
                        {inv.currency} {amount.toFixed(2)}
                      </div>
                      <div className="text-[11px] text-gray-500">
                        {inv.coupa_paid_at ? `Paid ${new Date(inv.coupa_paid_at).toLocaleDateString()}` :
                         inv.approved_at    ? `Approved ${new Date(inv.approved_at).toLocaleDateString()}` :
                         inv.submitted_at   ? `Submitted ${new Date(inv.submitted_at).toLocaleDateString()}` : ''}
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
