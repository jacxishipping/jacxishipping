'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

type CustomerDashboardSummaryProps = {
  role?: string;
};

type ShipmentSummary = {
  id: string;
  vehicleMake?: string;
  vehicleModel?: string;
  vehicleVIN?: string;
  status: string;
  container?: { containerNumber?: string } | null;
};

type InvoiceSummary = {
  id: string;
  invoiceNumber: string;
  status: string;
  total: number;
  amountPaid: number;
  dueDate?: string;
};

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
}

function labelStatus(status: string) {
  return status.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (char) => char.toUpperCase());
}

function vehicleLabel(shipment: ShipmentSummary) {
  const vehicle = [shipment.vehicleMake, shipment.vehicleModel].filter(Boolean).join(' ');
  return vehicle || shipment.vehicleVIN || 'Shipment';
}

export default function CustomerDashboardSummary({ role: _role }: CustomerDashboardSummaryProps) {
  const [shipments, setShipments] = useState<ShipmentSummary[]>([]);
  const [invoices, setInvoices] = useState<InvoiceSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadData() {
      try {
        const [shipmentsRes, invoicesRes] = await Promise.all([
          fetch('/api/search?type=shipments&limit=8'),
          fetch('/api/invoices?limit=8'),
        ]);

        const [shipmentsData, invoicesData] = await Promise.all([
          shipmentsRes.json(),
          invoicesRes.json(),
        ]);

        setShipments((shipmentsData.results || shipmentsData.shipments || []).slice(0, 8));
        const loadedInvoices: InvoiceSummary[] = invoicesData.invoices || invoicesData.results || [];
        setInvoices(
          loadedInvoices
            .filter((invoice) => !['PAID', 'VOID', 'CANCELLED'].includes(invoice.status?.toUpperCase()))
            .slice(0, 8),
        );
      } catch {
        setError('Could not load your shipments and invoices.');
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, []);

  if (loading) {
    return (
      <div className="grid gap-4 lg:grid-cols-2">
        {[0, 1].map((panel) => (
          <div key={panel} className="h-64 animate-pulse rounded-xl border border-[var(--border)] bg-[var(--panel)]" />
        ))}
      </div>
    );
  }

  if (error) {
    return <p className="text-sm text-[var(--error)]">{error}</p>;
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--panel)]">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">My shipments</h2>
          <Link href="/dashboard/shipments" className="text-xs font-medium text-[var(--accent-gold-text)]">
            View all
          </Link>
        </div>
        {shipments.length === 0 ? (
          <p className="px-4 py-8 text-sm text-[var(--text-secondary)]">No shipments yet.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="text-xs text-[var(--text-secondary)]">
                <th className="px-4 py-2 font-medium">Vehicle</th>
                <th className="px-4 py-2 font-medium">Status</th>
                <th className="px-4 py-2 font-medium">Container</th>
              </tr>
            </thead>
            <tbody>
              {shipments.map((shipment) => (
                <tr key={shipment.id} className="border-t border-[var(--border)]">
                  <td className="px-4 py-2.5">
                    <Link href={`/dashboard/shipments/${shipment.id}`} className="font-medium text-[var(--text-primary)] hover:text-[var(--accent-gold-text)]">
                      {vehicleLabel(shipment)}
                    </Link>
                  </td>
                  <td className="px-4 py-2.5 text-[var(--text-secondary)]">{labelStatus(shipment.status || 'Unknown')}</td>
                  <td className="px-4 py-2.5 text-[var(--text-secondary)]">{shipment.container?.containerNumber || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--panel)]">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Open invoices</h2>
          <Link href="/dashboard/invoices" className="text-xs font-medium text-[var(--accent-gold-text)]">
            View all
          </Link>
        </div>
        {invoices.length === 0 ? (
          <p className="px-4 py-8 text-sm text-[var(--text-secondary)]">No open invoices.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="text-xs text-[var(--text-secondary)]">
                <th className="px-4 py-2 font-medium">Invoice</th>
                <th className="px-4 py-2 font-medium">Status</th>
                <th className="px-4 py-2 text-right font-medium">Balance</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((invoice) => (
                <tr key={invoice.id} className="border-t border-[var(--border)]">
                  <td className="px-4 py-2.5">
                    <Link href={`/dashboard/invoices/${invoice.id}`} className="font-medium text-[var(--text-primary)] hover:text-[var(--accent-gold-text)]">
                      {invoice.invoiceNumber || 'Invoice'}
                    </Link>
                  </td>
                  <td className="px-4 py-2.5 text-[var(--text-secondary)]">{labelStatus(invoice.status || 'Open')}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-[var(--text-primary)]">
                    {formatCurrency(Math.max(0, Number(invoice.total || 0) - Number(invoice.amountPaid || 0)))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
