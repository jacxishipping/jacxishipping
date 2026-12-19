export function shouldPostInvoiceLineToLedger(lineItemType: string): boolean {
  const excludedTypes = new Set(['PURCHASE_PRICE', 'VEHICLE_PRICE', 'DISCOUNT']);
  return !excludedTypes.has(String(lineItemType).toUpperCase());
}

export function normalizeInvoiceExpenseDescription(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function invoiceLineItemMatchesLedgerEntry(
  lineItem: { shipmentId?: string | null; description: string; amount: number },
  ledgerEntry: { shipmentId?: string | null; description: string; amount: number },
) {
  const sameShipment =
    !lineItem.shipmentId ||
    !ledgerEntry.shipmentId ||
    lineItem.shipmentId === ledgerEntry.shipmentId;

  if (!sameShipment) {
    return false;
  }

  const amountDelta = Math.abs((ledgerEntry.amount ?? 0) - (lineItem.amount ?? 0));
  if (amountDelta > 0.01) {
    return false;
  }

  const lineDescription = normalizeInvoiceExpenseDescription(lineItem.description);
  const entryDescription = normalizeInvoiceExpenseDescription(ledgerEntry.description);

  if (!lineDescription || !entryDescription) {
    return false;
  }

  return (
    lineDescription === entryDescription ||
    entryDescription.includes(lineDescription) ||
    lineDescription.includes(entryDescription)
  );
}

import type { Prisma } from '@prisma/client';
import { roundToCents } from '@/lib/financial/money';

type InvoiceAdjustmentKind = 'DISCOUNT' | 'TAX';

/**
 * Keeps the customer ledger in sync with an invoice's invoice-level
 * adjustments. Line items are posted gross, so a discount is a CREDIT and tax
 * is a DEBIT; together they make the ledger equal the invoice total.
 * Idempotent: re-running with the same amounts changes nothing.
 */
export async function syncInvoiceAdjustmentLedgerEntries(
  tx: Prisma.TransactionClient,
  invoice: { id: string; invoiceNumber: string; userId: string; notes?: string | null },
  adjustments: { discount: number; tax: number },
  actorId: string,
): Promise<void> {
  const existing = await tx.ledgerEntry.findMany({
    where: { userId: invoice.userId, metadata: { path: ['invoiceId'], equals: invoice.id } },
    select: { id: true, amount: true, type: true, metadata: true },
  });

  const findAdjustment = (kind: InvoiceAdjustmentKind) =>
    existing.find((entry) => {
      const meta = entry.metadata;
      return (
        !!meta &&
        typeof meta === 'object' &&
        !Array.isArray(meta) &&
        (meta as Record<string, unknown>).invoiceAdjustment === kind
      );
    });

  const desired: Array<{
    kind: InvoiceAdjustmentKind;
    type: 'CREDIT' | 'DEBIT';
    amount: number;
    description: string;
  }> = [
    {
      kind: 'DISCOUNT',
      type: 'CREDIT',
      amount: roundToCents(Math.max(0, adjustments.discount || 0)),
      description: `Invoice discount - ${invoice.invoiceNumber}`,
    },
    {
      kind: 'TAX',
      type: 'DEBIT',
      amount: roundToCents(Math.max(0, adjustments.tax || 0)),
      description: `Invoice tax - ${invoice.invoiceNumber}`,
    },
  ];

  for (const adjustment of desired) {
    const entry = findAdjustment(adjustment.kind);

    if (adjustment.amount <= 0) {
      if (entry) await tx.ledgerEntry.delete({ where: { id: entry.id } });
      continue;
    }

    if (!entry) {
      await tx.ledgerEntry.create({
        data: {
          userId: invoice.userId,
          description: adjustment.description,
          type: adjustment.type,
          amount: adjustment.amount,
          balance: 0,
          createdBy: actorId,
          notes: invoice.notes ?? null,
          metadata: {
            invoiceId: invoice.id,
            invoiceNumber: invoice.invoiceNumber,
            invoiceAdjustment: adjustment.kind,
            isExpense: false,
            paymentMode: 'DUE',
          },
        },
      });
      continue;
    }

    if (Math.abs(entry.amount - adjustment.amount) > 0.001 || entry.type !== adjustment.type) {
      await tx.ledgerEntry.update({
        where: { id: entry.id },
        data: { amount: adjustment.amount, type: adjustment.type, description: adjustment.description },
      });
    }
  }
}
