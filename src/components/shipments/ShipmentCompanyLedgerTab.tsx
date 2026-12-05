'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Building2, DollarSign, Pencil, Plus, ReceiptText } from 'lucide-react';
import { DashboardPanel } from '@/components/dashboard/DashboardSurface';
import { Button, FormField, Modal, Select, toast } from '@/components/design-system';
import { formatMoney } from '@/lib/format';
import type { Shipment } from '@/components/shipments/shipment-detail-types';
import CompanyPriceListDrawer from '@/components/finance/CompanyPriceListDrawer';
import { extractStateCode } from '@/lib/shipment-price-list-lifecycle';
import LedgerAttachmentField, { LedgerAttachment } from '@/components/finance/LedgerAttachmentField';

type ShipmentCompanyLedgerTabProps = {
  shipmentId: string;
  companies: Array<{ id: string; name: string; source: 'Shipping' | 'Dispatch' | 'Transit' }>;
  entries: NonNullable<Shipment['companyLedgerEntries']>;
  paymentSummary: NonNullable<Shipment['companyPaymentSummary']>;
  canManageLedger: boolean;
  onTransactionCreated: () => void;
  shipment?: Shipment;
};

type CompanyLedgerEntryRow = NonNullable<Shipment['companyLedgerEntries']>[number];

type EntryForm = {
  description: string;
  amount: string;
  transactionDate: string;
  category: string;
  reference: string;
  notes: string;
};

const emptyForm = (): EntryForm => ({
  description: '',
  amount: '',
  transactionDate: new Date().toISOString().slice(0, 10),
  category: '',
  reference: '',
  notes: '',
});

/**
 * Auto-generated expense-recovery entries are managed from their originating expense
 * surface and would desync from the customer ledger if edited here, so they are
 * intentionally excluded from the row edit action (same rule as the company ledger page).
 */
function isExpenseRecoveryEntry(entry: CompanyLedgerEntryRow) {
  const metadata = (entry.metadata ?? {}) as Record<string, unknown>;
  const reference = (entry.reference || '').toLowerCase();

  return (
    metadata.isExpenseRecovery === true ||
    metadata.isDispatchExpense === true ||
    metadata.isTransitExpense === true ||
    metadata.isContainerExpense === true ||
    metadata.isShipmentShippingFare === true ||
    metadata.isShipmentDamage === true ||
    reference.startsWith('shipment-expense:') ||
    reference.startsWith('dispatch-expense:') ||
    reference.startsWith('transit-expense:') ||
    reference.startsWith('container-expense:') ||
    reference.startsWith('shipment-shipping-fare:') ||
    reference.startsWith('shipment-damage:')
  );
}

export default function ShipmentCompanyLedgerTab({
  shipmentId,
  companies,
  entries,
  paymentSummary,
  canManageLedger,
  onTransactionCreated,
  shipment,
}: ShipmentCompanyLedgerTabProps) {
  const [form, setForm] = useState<EntryForm>(emptyForm);
  const [isPayment, setIsPayment] = useState(false);
  const [open, setOpen] = useState(false);
  const [posting, setPosting] = useState(false);
  const [attachment, setAttachment] = useState<LedgerAttachment | null>(null);
  const [selectedCompanyId, setSelectedCompanyId] = useState('');
  const [editingEntry, setEditingEntry] = useState<CompanyLedgerEntryRow | null>(null);
  const [editForm, setEditForm] = useState<EntryForm>(emptyForm);
  const [editType, setEditType] = useState<'DEBIT' | 'CREDIT'>('CREDIT');
  const [editOpen, setEditOpen] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [openPriceListDrawer, setOpenPriceListDrawer] = useState(false);
  const company = companies.find((candidate) => candidate.id === selectedCompanyId) || companies[0] || null;
  const companyEntries = company ? entries.filter((entry) => entry.companyId === company.id) : [];

  const openEntryForm = (payment: boolean) => {
    setIsPayment(payment);
    setForm({
      ...emptyForm(),
      category: payment ? 'Payment' : '',
      description: payment ? `Payment to ${company?.name || 'Company'}` : '',
    });
    setOpen(true);
  };

  const handleSubmit = async () => {
    if (!company) return;
    if (!form.description.trim()) {
      toast.error('Description is required');
      return;
    }

    const amount = Number(form.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error('Enter an amount greater than zero');
      return;
    }

    setPosting(true);
    try {
      const response = await fetch(`/api/finance/companies/${company.id}/ledger`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: form.description.trim(),
          type: isPayment ? 'DEBIT' : 'CREDIT',
          amount,
          transactionDate: form.transactionDate,
          category: form.category.trim() || undefined,
          reference: form.reference.trim() || undefined,
          notes: form.notes.trim() || undefined,
          metadata: {
            shipmentId,
            ...(attachment ? {
              attachmentUrl: attachment.url,
              attachmentName: attachment.name,
              attachmentType: attachment.type,
            } : {}),
            ...(isPayment ? { isCompanyPayment: true, paymentScope: 'SHIPMENT' } : {}),
          },
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to save company transaction');
      }

      toast.success(isPayment ? 'Company payment recorded' : 'Company transaction added');
      setOpen(false);
      setAttachment(null);
      onTransactionCreated();
    } catch (error) {
      toast.error('Unable to save company transaction', {
        description: error instanceof Error ? error.message : 'Please try again',
      });
    } finally {
      setPosting(false);
    }
  };

  const openEditEntry = async (entry: CompanyLedgerEntryRow) => {
    try {
      // The shipment payload does not carry category, so fetch the full entry to prefill it.
      const response = await fetch(`/api/finance/companies/ledger/${entry.id}`, { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to load transaction');

      const fullEntry = data.entry as CompanyLedgerEntryRow & { category?: string | null };
      setEditingEntry(entry);
      setEditType(fullEntry.type === 'DEBIT' ? 'DEBIT' : 'CREDIT');
      setEditForm({
        description: fullEntry.description || '',
        amount: String(fullEntry.amount),
        transactionDate: new Date(fullEntry.transactionDate).toISOString().slice(0, 10),
        category: fullEntry.category || '',
        reference: fullEntry.reference || '',
        notes: fullEntry.notes || '',
      });
      setEditOpen(true);
    } catch (error) {
      toast.error('Unable to load company transaction', {
        description: error instanceof Error ? error.message : 'Please try again',
      });
    }
  };

  const handleUpdateEntry = async () => {
    if (!editingEntry) return;
    if (!editForm.description.trim()) {
      toast.error('Description is required');
      return;
    }

    const amount = Number(editForm.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error('Enter an amount greater than zero');
      return;
    }

    setUpdating(true);
    try {
      const response = await fetch(`/api/finance/companies/ledger/${editingEntry.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: editForm.description.trim(),
          type: editType,
          amount,
          transactionDate: editForm.transactionDate,
          category: editForm.category.trim() || null,
          reference: editForm.reference.trim() || null,
          notes: editForm.notes.trim() || null,
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to update company transaction');
      }

      toast.success('Company transaction updated');
      setEditOpen(false);
      setEditingEntry(null);
      onTransactionCreated();
    } catch (error) {
      toast.error('Unable to update company transaction', {
        description: error instanceof Error ? error.message : 'Please try again',
      });
    } finally {
      setUpdating(false);
    }
  };

  if (!company) {
    return (
      <DashboardPanel title="Company Ledger" description="Company transactions linked to this shipment">
        <p className="py-4 text-sm text-[var(--text-secondary)]">Assign a shipping, dispatch, or transit company to use this ledger.</p>
      </DashboardPanel>
    );
  }

  return (
    <>
      <DashboardPanel
        title="Company Ledger"
        description={`Transactions with ${company.name} for this shipment`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={<ReceiptText className="h-4 w-4 text-[var(--accent-gold)]" />}
              onClick={() => setOpenPriceListDrawer(true)}
            >
              Price List
            </Button>
            <Link href={`/dashboard/finance/companies/${company.id}`}>
              <Button variant="outline" size="sm" icon={<Building2 className="h-4 w-4" />}>Open Ledger</Button>
            </Link>
            {canManageLedger && (
              <>
                <Button variant="outline" size="sm" icon={<DollarSign className="h-4 w-4" />} onClick={() => openEntryForm(true)}>Record Payment</Button>
                <Button size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => openEntryForm(false)}>Add Transaction</Button>
              </>
            )}
          </div>
        }
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-[var(--text-secondary)]">Company payment:</span>
            <span className={paymentSummary.status === 'PAID_TO_COMPANY' ? 'font-semibold text-emerald-600' : paymentSummary.status === 'PARTIAL' ? 'font-semibold text-[var(--warning)]' : 'font-semibold text-[var(--text-primary)]'}>
              {paymentSummary.status === 'PAID_TO_COMPANY' ? 'Paid to company' : paymentSummary.status === 'PARTIAL' ? 'Partially paid to company' : paymentSummary.status === 'UNPAID' ? 'Unpaid to company' : 'No payment due'}
            </span>
            <span className="text-[var(--text-secondary)]">Paid {formatMoney(paymentSummary.paid)} of {formatMoney(paymentSummary.charged)}</span>
          </div>
          <button
            type="button"
            onClick={() => setOpenPriceListDrawer(true)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-gold)] hover:underline cursor-pointer"
          >
            <ReceiptText className="h-3.5 w-3.5" />
            View {company.name} Price List
          </button>
        </div>
        {companies.length > 1 && (
          <div style={{maxWidth: 360, marginBottom: '16px'}}>
            <Select label="Company ledger" value={company.id} onChange={(val) => setSelectedCompanyId(String(val))} size="small" options={companies.map((candidate) => ({ value: candidate.id, label: `${candidate.source}: ${candidate.name}` }))} />
          </div>
        )}
        {companyEntries.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-10 text-center text-[var(--text-secondary)]">
            <ReceiptText className="h-7 w-7 text-[var(--accent-gold)]" />
            <p className="text-sm">No company ledger transactions are linked to this shipment.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-[var(--border)] text-xs uppercase text-[var(--text-secondary)]">
                <tr>
                  <th className="px-3 py-3">Date</th>
                  <th className="px-3 py-3">Description</th>
                  <th className="px-3 py-3">Type</th>
                  <th className="px-3 py-3 text-right">Amount</th>
                  <th className="px-3 py-3 text-right">Balance</th>
                  {canManageLedger && <th className="px-3 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {companyEntries.map((entry) => (
                  <tr key={entry.id} className="border-b border-[var(--border)] last:border-0">
                    <td className="px-3 py-3 text-[var(--text-secondary)]">{new Date(entry.transactionDate).toLocaleDateString()}</td>
                    <td className="px-3 py-3 text-[var(--text-primary)]">
                      <p className="font-medium">{entry.description}</p>
                      {entry.notes && <p className="mt-1 text-xs text-[var(--text-secondary)]">{entry.notes}</p>}
                      {typeof (entry.metadata as Record<string, unknown> | null)?.attachmentUrl === 'string' && (
                        <a
                          href={(entry.metadata as Record<string, unknown>).attachmentUrl as string}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1 inline-flex text-xs font-semibold text-[var(--accent-gold)] hover:underline"
                        >
                          Attachment: {typeof (entry.metadata as Record<string, unknown>).attachmentName === 'string' ? (entry.metadata as Record<string, unknown>).attachmentName as string : 'View file'}
                        </a>
                      )}
                    </td>
                    <td className="px-3 py-3"><span className={entry.type === 'DEBIT' ? 'text-emerald-600' : 'text-red-600'}>{entry.type === 'DEBIT' ? 'Payment' : 'Charge'}</span></td>
                    <td className="px-3 py-3 text-right font-medium text-[var(--text-primary)]">{formatMoney(entry.amount)}</td>
                    <td className="px-3 py-3 text-right text-[var(--text-secondary)]">{formatMoney(entry.balance)}</td>
                    {canManageLedger && (
                      <td className="px-3 py-3 text-right">
                        {!isExpenseRecoveryEntry(entry) && (
                          <button
                            type="button"
                            onClick={() => void openEditEntry(entry)}
                            className="flex items-center justify-center rounded p-1 text-[var(--text-secondary)] transition-colors hover:bg-[rgba(var(--accent-gold-rgb),0.12)] hover:text-[var(--accent-gold)]"
                            title="Edit transaction"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DashboardPanel>

      <Modal
        open={open}
        onClose={() => !posting && setOpen(false)}
        title={isPayment ? `Record Payment to ${company.name}` : `Add Transaction for ${company.name}`}
        size="sm"
        actions={
          <>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={posting}>Cancel</Button>
            <Button onClick={() => void handleSubmit()} disabled={posting}>{posting ? 'Saving...' : isPayment ? 'Record Payment' : 'Save Transaction'}</Button>
          </>
        }
      >
        <div style={{display: 'grid', gap: '16px', paddingTop: '12px'}}>
          <FormField label="Description" value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} required />
          <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px'}}>
            <FormField label="Amount" type="number" inputProps={{ min: 0.01, step: 0.01 }} value={form.amount} onChange={(event) => setForm((current) => ({ ...current, amount: event.target.value }))} required />
            <FormField label="Transaction Date" type="date" InputLabelProps={{ shrink: true }} value={form.transactionDate} onChange={(event) => setForm((current) => ({ ...current, transactionDate: event.target.value }))} />
          </div>
          <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px'}}>
            <FormField label="Category" value={form.category} onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))} />
            <FormField label="Reference" value={form.reference} onChange={(event) => setForm((current) => ({ ...current, reference: event.target.value }))} />
          </div>
          <FormField label="Notes" rows={3} multiline value={form.notes} onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))} />
          <div>
            <div className="mb-2 text-sm font-semibold text-[var(--text-primary)]">Attachment</div>
            <LedgerAttachmentField value={attachment} onChange={setAttachment} />
          </div>
        </div>
      </Modal>

      <Modal
        open={editOpen}
        onClose={() => !updating && setEditOpen(false)}
        title={`Edit Transaction for ${company.name}`}
        size="sm"
        actions={
          <>
            <Button variant="outline" onClick={() => setEditOpen(false)} disabled={updating}>Cancel</Button>
            <Button onClick={() => void handleUpdateEntry()} disabled={updating}>{updating ? 'Saving...' : 'Save Changes'}</Button>
          </>
        }
      >
        <div style={{display: 'grid', gap: '16px', paddingTop: '12px'}}>
          <FormField label="Description" value={editForm.description} onChange={(event) => setEditForm((current) => ({ ...current, description: event.target.value }))} required />
          <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px'}}>
            <Select label="Type" value={editType} onChange={(val) => setEditType(String(val) as 'DEBIT' | 'CREDIT')} options={[{ value: "DEBIT", label: 'Payment' }, { value: "CREDIT", label: 'Charge' }]} />
            <FormField label="Amount" type="number" inputProps={{ min: 0.01, step: 0.01 }} value={editForm.amount} onChange={(event) => setEditForm((current) => ({ ...current, amount: event.target.value }))} required />
          </div>
          <FormField label="Transaction Date" type="date" InputLabelProps={{ shrink: true }} value={editForm.transactionDate} onChange={(event) => setEditForm((current) => ({ ...current, transactionDate: event.target.value }))} />
          <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px'}}>
            <FormField label="Category" value={editForm.category} onChange={(event) => setEditForm((current) => ({ ...current, category: event.target.value }))} />
            <FormField label="Reference" value={editForm.reference} onChange={(event) => setEditForm((current) => ({ ...current, reference: event.target.value }))} />
          </div>
          <FormField label="Notes" rows={3} multiline value={editForm.notes} onChange={(event) => setEditForm((current) => ({ ...current, notes: event.target.value }))} />
        </div>
      </Modal>

      {/* Company Price List Drawer */}
      <CompanyPriceListDrawer
        open={openPriceListDrawer}
        onClose={() => setOpenPriceListDrawer(false)}
        companyId={company.id}
        companyName={company.name}
        companyType={company.source}
        highlightLane={
          shipment
            ? {
                stateCode:
                  shipment.priceListPricingSnapshot?.matchedLane?.stateCode ||
                  extractStateCode(shipment.purchaseLocation) ||
                  extractStateCode(shipment.auctionName),
                branch: shipment.priceListPricingSnapshot?.matchedLane?.branch || shipment.auctionName,
                city: shipment.priceListPricingSnapshot?.matchedLane?.city || shipment.purchaseLocation,
                totalPrice: shipment.priceListPricingSnapshot?.totalPrice,
              }
            : null
        }
      />
    </>
  );
}
