import {
  LineItemType,
  PaymentMethod,
  Prisma,
  ShipmentBillingMilestone,
  ShipmentChargeCategory,
  ShipmentChargeSourceType,
  ShipmentChargeStatus,
} from '@prisma/client';
import { prisma } from '@/lib/db';

type ShipmentChargeDbClient = Prisma.TransactionClient | typeof prisma;

type ShipmentChargeRecord = {
  id: string;
  chargeCode: string;
  category: ShipmentChargeCategory;
  description: string;
  quantity: number;
  unitAmount: number;
  totalAmount: number;
  shipmentId: string;
};

type LedgerChargeSyncInput = {
  entryId: string;
  userId: string;
  shipmentId?: string | null;
  description: string;
  type: 'DEBIT' | 'CREDIT';
  amount: number;
  transactionDate: Date;
  transactionInfoType?: 'CAR_PAYMENT' | 'SHIPPING_PAYMENT' | 'STORAGE_PAYMENT' | null;
  notes?: string | null;
  metadata?: Prisma.JsonValue;
  actorId: string;
};

function asRecord(value: Prisma.JsonValue | undefined): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {};
  }

  return value as Record<string, unknown>;
}

function sanitizeCodePart(value: string) {
  return value
    .trim()
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toUpperCase();
}

function resolveChargeCategory(expenseType?: string | null, transactionInfoType?: string | null, metadata?: Prisma.JsonValue) {
  const record = asRecord(metadata);

  if (record.isShipmentPurchasePrice === true || transactionInfoType === 'CAR_PAYMENT') {
    return ShipmentChargeCategory.PURCHASE;
  }

  switch ((expenseType || '').toUpperCase()) {
    case 'INSURANCE':
      return ShipmentChargeCategory.INSURANCE;
    case 'CUSTOMS':
    case 'CUSTOMS_DUTY':
    case 'PORT_CHARGES':
      return ShipmentChargeCategory.CUSTOMS;
    case 'STORAGE_FEE':
      return ShipmentChargeCategory.STORAGE;
    case 'HANDLING_FEE':
    case 'TOWING':
      return ShipmentChargeCategory.HANDLING;
    case 'DAMAGE':
      return ShipmentChargeCategory.DAMAGE;
    case 'DISCOUNT':
    case 'CREDIT':
      return ShipmentChargeCategory.CREDIT;
    case 'SHIPPING_FEE':
    case 'INLAND_TRANSPORT':
      return ShipmentChargeCategory.SHIPPING;
    default:
      return ShipmentChargeCategory.OTHER;
  }
}

function resolveBillingMilestone(category: ShipmentChargeCategory) {
  switch (category) {
    case ShipmentChargeCategory.PURCHASE:
      return ShipmentBillingMilestone.PURCHASE;
    case ShipmentChargeCategory.SHIPPING:
    case ShipmentChargeCategory.INSURANCE:
    case ShipmentChargeCategory.HANDLING:
      return ShipmentBillingMilestone.ORIGIN_HANDOFF;
    case ShipmentChargeCategory.CUSTOMS:
    case ShipmentChargeCategory.STORAGE:
      return ShipmentBillingMilestone.DESTINATION_PORT;
    case ShipmentChargeCategory.DAMAGE:
    case ShipmentChargeCategory.CREDIT:
      return ShipmentBillingMilestone.FINAL_SETTLEMENT;
    default:
      return ShipmentBillingMilestone.MANUAL;
  }
}

function resolveLineItemType(category: ShipmentChargeCategory, totalAmount: number): LineItemType {
  if (totalAmount < 0 || category === ShipmentChargeCategory.CREDIT || category === ShipmentChargeCategory.DAMAGE) {
    return 'DISCOUNT';
  }

  switch (category) {
    case ShipmentChargeCategory.PURCHASE:
      return 'PURCHASE_PRICE';
    case ShipmentChargeCategory.SHIPPING:
      return 'SHIPPING_FEE';
    case ShipmentChargeCategory.INSURANCE:
      return 'INSURANCE';
    case ShipmentChargeCategory.CUSTOMS:
      return 'CUSTOMS_FEE';
    case ShipmentChargeCategory.STORAGE:
      return 'STORAGE_FEE';
    case ShipmentChargeCategory.HANDLING:
      return 'HANDLING_FEE';
    default:
      return 'OTHER_FEE';
  }
}

function shouldSyncFromLedgerEntry(input: LedgerChargeSyncInput) {
  if (!input.shipmentId || input.type !== 'DEBIT') {
    return false;
  }

  const metadata = asRecord(input.metadata);

  if (metadata.isShipmentPurchasePrice === true || input.transactionInfoType === 'CAR_PAYMENT') {
    return false;
  }

  if (metadata.isPaymentAllocation === true) {
    return false;
  }

  if (
    metadata.paymentType === 'invoice_payment' ||
    metadata.paymentType === 'invoice_charge' ||
    metadata.paymentType === 'payment_received'
  ) {
    return false;
  }

  const isInvoiceableExpense =
    metadata.isExpense === true ||
    metadata.pendingInvoice === true ||
    typeof metadata.expenseType === 'string';

  if (!isInvoiceableExpense) {
    return false;
  }

  return true;
}

async function reopenShipmentPaymentStatusIfNeeded(
  db: ShipmentChargeDbClient,
  shipmentId: string,
  chargeStatus: ShipmentChargeStatus,
) {
  if (chargeStatus !== ShipmentChargeStatus.APPROVED) {
    return;
  }

  await db.shipment.updateMany({
    where: {
      id: shipmentId,
      paymentStatus: 'COMPLETED',
    },
    data: {
      paymentStatus: 'PENDING',
    },
  });
}

export async function syncShipmentChargeFromLedgerEntry(
  db: ShipmentChargeDbClient,
  input: LedgerChargeSyncInput,
) {
  const shipmentId = input.shipmentId;
  if (!shipmentId) {
    return null;
  }

  const existingCharge = await db.shipmentCharge.findFirst({
    where: {
      sourceType: 'LEDGER_ENTRY',
      sourceId: input.entryId,
    },
    select: {
      id: true,
      status: true,
      invoiceId: true,
      voidedAt: true,
      chargeCode: true,
      category: true,
      billingMilestone: true,
      description: true,
      quantity: true,
      unitAmount: true,
      totalAmount: true,
      currency: true,
      notes: true,
      metadata: true,
      approvedAt: true,
      approvedBy: true,
    },
  });

  if (!shouldSyncFromLedgerEntry(input)) {
    if (
      existingCharge &&
      existingCharge.status !== ShipmentChargeStatus.PAID &&
      existingCharge.status !== ShipmentChargeStatus.INVOICED &&
      existingCharge.status !== ShipmentChargeStatus.VOID
    ) {
      await db.shipmentCharge.update({
        where: { id: existingCharge.id },
        data: {
          invoiceId: null,
          status: ShipmentChargeStatus.VOID,
          invoicedAt: null,
          voidedAt: new Date(),
        },
      });

      await db.shipmentChargeAuditLog.create({
        data: {
          chargeId: existingCharge.id,
          action: 'LEDGER_SYNC_SKIPPED',
          description: `Shipment charge detached from non-invoiceable ledger entry ${input.entryId}`,
          performedBy: input.actorId,
          metadata: {
            ledgerEntryId: input.entryId,
          },
        },
      });
    }

    return null;
  }

  const metadata = asRecord(input.metadata);
  const expenseType = typeof metadata.expenseType === 'string' ? metadata.expenseType : null;
  const category = resolveChargeCategory(expenseType, input.transactionInfoType, input.metadata);
  const billingMilestone = resolveBillingMilestone(category);
  const chargeCode = sanitizeCodePart(
    typeof metadata.chargeCode === 'string'
      ? metadata.chargeCode
      : expenseType || input.transactionInfoType || category,
  ) || 'MANUAL_DEBIT';
  const currency = typeof metadata.currency === 'string' ? metadata.currency : 'USD';

  const chargeData = {
    shipmentId,
    userId: input.userId,
    chargeCode,
    category,
    billingMilestone,
    sourceType: 'LEDGER_ENTRY' as const,
    sourceId: input.entryId,
    description: input.description,
    quantity: 1,
    unitAmount: input.amount,
    totalAmount: input.amount,
    currency,
    status: 'APPROVED' as const,
    billableAt: input.transactionDate,
    approvedBy: input.actorId,
    approvedAt: new Date(),
    notes: input.notes,
    metadata: {
      ...metadata,
      ledgerEntryId: input.entryId,
      ledgerTransactionInfoType: input.transactionInfoType ?? null,
      origin: 'ledger-sync',
    } satisfies Prisma.InputJsonValue,
  };

  const existingMetadata = asRecord(existingCharge?.metadata);
  const isManuallyVoided =
    existingCharge?.status === ShipmentChargeStatus.VOID && existingMetadata.manuallyVoided === true;

  if (existingCharge && isManuallyVoided) {
    return existingCharge;
  }

  const nextStatus =
    existingCharge?.status === 'PAID'
      ? ShipmentChargeStatus.PAID
      : existingCharge?.status === 'INVOICED'
      ? ShipmentChargeStatus.INVOICED
      : existingCharge?.status === 'DISPUTED'
      ? ShipmentChargeStatus.DISPUTED
      : ShipmentChargeStatus.APPROVED;

  if (existingCharge) {
    const wasVoid = existingCharge.status === ShipmentChargeStatus.VOID;
    const isUnchanged =
      !wasVoid &&
      existingCharge.status === nextStatus &&
      existingCharge.description === input.description &&
      existingCharge.unitAmount === input.amount &&
      existingCharge.totalAmount === input.amount &&
      existingCharge.chargeCode === chargeCode &&
      existingCharge.category === category &&
      existingCharge.billingMilestone === billingMilestone &&
      existingCharge.currency === currency;

    // Idempotent read-through: avoid rewriting unchanged charges, overwriting
    // manual charge notes, or appending noisy audit logs on every billing tab load.
    if (isUnchanged) {
      return existingCharge;
    }

    const amountIncreased =
      typeof existingCharge.totalAmount === 'number' && input.amount > existingCharge.totalAmount;

    const charge = await db.shipmentCharge.update({
      where: { id: existingCharge.id },
      data: {
        ...chargeData,
        status: nextStatus,
        voidedAt: null,
        approvedAt: existingCharge.approvedAt ?? (nextStatus === ShipmentChargeStatus.APPROVED ? new Date() : null),
        approvedBy: existingCharge.approvedBy ?? (nextStatus === ShipmentChargeStatus.APPROVED ? input.actorId : null),
        // Preserve any manual billing note when the ledger entry itself has no note.
        notes: existingCharge.notes && !input.notes ? existingCharge.notes : input.notes,
      },
    });

    await db.shipmentChargeAuditLog.create({
      data: {
        chargeId: charge.id,
        action: 'SYNC_FROM_LEDGER',
        description: `Shipment charge synced from ledger entry ${input.entryId}`,
        performedBy: input.actorId,
        metadata: {
          ledgerEntryId: input.entryId,
        },
      },
    });

    if (wasVoid || amountIncreased) {
      await reopenShipmentPaymentStatusIfNeeded(db, shipmentId, nextStatus);
    }

    return charge;
  }

  const charge = await db.shipmentCharge.create({
    data: {
      ...chargeData,
      status: ShipmentChargeStatus.APPROVED,
    },
  });

  await db.shipmentChargeAuditLog.create({
    data: {
      chargeId: charge.id,
      action: 'CREATE_FROM_LEDGER',
      description: `Shipment charge created from ledger entry ${input.entryId}`,
      performedBy: input.actorId,
      metadata: {
        ledgerEntryId: input.entryId,
      },
    },
  });

  await reopenShipmentPaymentStatusIfNeeded(db, shipmentId, ShipmentChargeStatus.APPROVED);

  return charge;
}

type UpsertSystemShipmentChargeInput = {
  shipmentId: string;
  userId: string;
  sourceType: ShipmentChargeSourceType;
  sourceId: string;
  chargeCode: string;
  category: ShipmentChargeCategory;
  billingMilestone?: ShipmentBillingMilestone;
  description: string;
  quantity?: number;
  unitAmount: number;
  totalAmount: number;
  currency?: string;
  actorId: string;
  notes?: string | null;
  metadata?: Prisma.InputJsonValue;
};

export async function upsertShipmentSystemCharge(
  db: ShipmentChargeDbClient,
  input: UpsertSystemShipmentChargeInput,
) {
  const existingCharge = await db.shipmentCharge.findFirst({
    where: {
      sourceType: input.sourceType,
      sourceId: input.sourceId,
    },
    select: {
      id: true,
      status: true,
      chargeCode: true,
      category: true,
      billingMilestone: true,
      description: true,
      quantity: true,
      unitAmount: true,
      totalAmount: true,
      currency: true,
      notes: true,
      metadata: true,
      approvedAt: true,
      approvedBy: true,
    },
  });

  const existingMetadata = asRecord(existingCharge?.metadata);
  if (existingCharge?.status === ShipmentChargeStatus.VOID && existingMetadata.manuallyVoided === true) {
    return existingCharge;
  }

  // Preserve manual review states (DISPUTED / DRAFT / PENDING_APPROVAL) as well
  // as settled states (PAID / INVOICED) so re-materializing or generating an
  // invoice never silently re-approves a disputed system charge.
  const preservedStatus =
    existingCharge?.status === ShipmentChargeStatus.PAID
      ? ShipmentChargeStatus.PAID
      : existingCharge?.status === ShipmentChargeStatus.INVOICED
      ? ShipmentChargeStatus.INVOICED
      : existingCharge?.status === ShipmentChargeStatus.DISPUTED
      ? ShipmentChargeStatus.DISPUTED
      : existingCharge?.status === ShipmentChargeStatus.DRAFT
      ? ShipmentChargeStatus.DRAFT
      : existingCharge?.status === ShipmentChargeStatus.PENDING_APPROVAL
      ? ShipmentChargeStatus.PENDING_APPROVAL
      : ShipmentChargeStatus.APPROVED;

  const billingMilestone = input.billingMilestone ?? resolveBillingMilestone(input.category);
  const quantity = input.quantity ?? 1;
  const currency = input.currency ?? 'USD';

  const chargeData = {
    shipmentId: input.shipmentId,
    userId: input.userId,
    sourceType: input.sourceType,
    sourceId: input.sourceId,
    chargeCode: input.chargeCode,
    category: input.category,
    billingMilestone,
    description: input.description,
    quantity,
    unitAmount: input.unitAmount,
    totalAmount: input.totalAmount,
    currency,
    status: preservedStatus,
    billableAt: new Date(),
    approvedBy: input.actorId,
    approvedAt: new Date(),
    notes: input.notes,
    metadata: input.metadata,
  };

  if (existingCharge) {
    const wasVoid = existingCharge.status === ShipmentChargeStatus.VOID;
    const isUnchanged =
      !wasVoid &&
      existingCharge.status === preservedStatus &&
      existingCharge.chargeCode === input.chargeCode &&
      existingCharge.category === input.category &&
      existingCharge.billingMilestone === billingMilestone &&
      existingCharge.description === input.description &&
      existingCharge.quantity === quantity &&
      existingCharge.unitAmount === input.unitAmount &&
      existingCharge.totalAmount === input.totalAmount &&
      existingCharge.currency === currency;

    if (isUnchanged) {
      return existingCharge;
    }

    const amountIncreased =
      typeof existingCharge.totalAmount === 'number' && input.totalAmount > existingCharge.totalAmount;

    const charge = await db.shipmentCharge.update({
      where: { id: existingCharge.id },
      data: {
        ...chargeData,
        voidedAt: null,
        approvedAt:
          existingCharge.approvedAt ??
          (preservedStatus === ShipmentChargeStatus.APPROVED ? new Date() : null),
        approvedBy:
          existingCharge.approvedBy ??
          (preservedStatus === ShipmentChargeStatus.APPROVED ? input.actorId : null),
        notes: existingCharge.notes && !input.notes ? existingCharge.notes : input.notes,
      },
    });

    if (wasVoid || amountIncreased) {
      await reopenShipmentPaymentStatusIfNeeded(db, input.shipmentId, preservedStatus);
    }

    return charge;
  }

  const charge = await db.shipmentCharge.create({
    data: chargeData,
  });

  await reopenShipmentPaymentStatusIfNeeded(db, input.shipmentId, preservedStatus);

  return charge;
}

export async function voidShipmentChargeSource(
  db: ShipmentChargeDbClient,
  sourceType: ShipmentChargeSourceType,
  sourceId: string,
) {
  await db.shipmentCharge.updateMany({
    where: {
      sourceType,
      sourceId,
      status: {
        notIn: [ShipmentChargeStatus.PAID, ShipmentChargeStatus.VOID],
      },
    },
    data: {
      invoiceId: null,
      status: ShipmentChargeStatus.VOID,
      voidedAt: new Date(),
      invoicedAt: null,
    },
  });
}

export function buildInvoiceLineItemFromCharge(charge: ShipmentChargeRecord) {
  return {
    description: charge.description,
    shipmentId: charge.shipmentId,
    type: resolveLineItemType(charge.category, charge.totalAmount),
    quantity: charge.quantity || 1,
    unitPrice: charge.unitAmount,
    amount: charge.totalAmount,
    chargeId: charge.id, // Phase 3: schema-enforced link to the source charge
  };
}

export async function markInvoiceShipmentChargesInvoiced(
  db: ShipmentChargeDbClient,
  invoiceId: string,
  chargeIds: string[],
) {
  if (!chargeIds.length) {
    return;
  }

  await db.shipmentCharge.updateMany({
    where: {
      id: { in: chargeIds },
    },
    data: {
      invoiceId,
      status: ShipmentChargeStatus.INVOICED,
      invoicedAt: new Date(),
    },
  });
}

export async function releaseInvoiceShipmentCharges(
  db: ShipmentChargeDbClient,
  invoiceId: string,
) {
  await db.shipmentCharge.updateMany({
    where: {
      invoiceId,
      status: {
        not: ShipmentChargeStatus.PAID,
      },
    },
    data: {
      invoiceId: null,
      status: ShipmentChargeStatus.APPROVED,
      invoicedAt: null,
    },
  });
}

export async function resetInvoiceShipmentCharges(
  db: ShipmentChargeDbClient,
  invoiceId: string,
) {
  await db.shipmentCharge.updateMany({
    where: {
      invoiceId,
    },
    data: {
      invoiceId: null,
      status: ShipmentChargeStatus.APPROVED,
      invoicedAt: null,
      paidAt: null,
    },
  });
}

export async function markInvoiceShipmentChargesPaid(
  db: ShipmentChargeDbClient,
  invoiceId: string,
) {
  await db.shipmentCharge.updateMany({
    where: {
      invoiceId,
    },
    data: {
      status: ShipmentChargeStatus.PAID,
      paidAt: new Date(),
    },
  });
}

/**
 * Map a free-form invoice payment method onto the Prisma `PaymentMethod` enum.
 * Invoice.paymentMethod is a loose string (it may hold CASH or provider names
 * that are not in the enum), so this normalises before writing a Payment row.
 */
export function normalizePaymentMethod(method?: string | null): PaymentMethod {
  const normalized = (method ?? '').trim().toUpperCase().replace(/[\s-]+/g, '_');
  const known: PaymentMethod[] = [
    'CREDIT_CARD',
    'DEBIT_CARD',
    'CASH',
    'CHECK',
    'BANK_TRANSFER',
    'PAYPAL',
    'STRIPE',
    'WIRE_TRANSFER',
  ];

  if ((known as string[]).includes(normalized)) {
    return normalized as PaymentMethod;
  }

  switch (normalized) {
    case 'CARD':
    case 'CREDIT':
      return PaymentMethod.CREDIT_CARD;
    case 'DEBIT':
      return PaymentMethod.DEBIT_CARD;
    case 'WIRE':
      return PaymentMethod.WIRE_TRANSFER;
    case 'ACH':
    case 'BANK':
    case 'CASH':
      return PaymentMethod.CASH;
    case 'CHECK':
      return PaymentMethod.CHECK;
    default:
      return PaymentMethod.BANK_TRANSFER;
  }
}

/**
 * Write a transaction-level reversal marker against a customer ledger.
 *
 * Creating a real DEBIT/CREDIT would corrupt the customer's running balance
 * and AR reports, so reversals use a zero-impact NOTE-flavoured row: it carries
 * `amount: 0`, is excluded from balance recalculation via `metadata.isReversal`,
 * and records the `reversalOfInvoiceId` so the ledger reports why an invoice
 * disappeared. Returns the created ledger entry id.
 */
export async function recordInvoiceReversalMarker(
  db: ShipmentChargeDbClient,
  input: {
    invoiceId: string;
    invoiceNumber: string;
    reason?: string | null;
    actorId: string;
    customerUserId?: string | null;
  },
) {
  // LedgerEntry.userId is a required foreign key to a real User. Without a
  // customer to attach the audit row to, skip the marker rather than insert a
  // sentinel that would violate the FK constraint.
  if (!input.customerUserId) {
    return null;
  }

  return db.ledgerEntry.create({
    data: {
      userId: input.customerUserId,
      shipmentId: null,
      description: `Invoice ${input.invoiceNumber} reversed${input.reason ? ` — ${input.reason}` : ''}`,
      type: 'CREDIT',
      amount: 0,
      balance: 0,
      createdBy: input.actorId,
      notes: input.reason ?? null,
      metadata: {
        isReversal: true,
        reversalOfInvoiceId: input.invoiceId,
        reversalOfInvoiceNumber: input.invoiceNumber,
        reason: input.reason ?? null,
      },
    },
  });
}

/**
 * Keep un-issued (DRAFT / PENDING) invoices synchronized immediately when one
 * or more charges are released from them (e.g. disputed from the Billing tab).
 * Removes the released line items, recalculates subtotal/total/amountRemaining,
 * and deletes empty DRAFT invoices that have no remaining items or payments.
 */
export async function syncMutableInvoicesAfterChargeRelease(
  db: ShipmentChargeDbClient,
  releases: Array<{ invoiceId: string; chargeId: string }>,
) {
  if (!releases.length) {
    return;
  }

  const chargeIdsByInvoiceId = new Map<string, string[]>();
  for (const release of releases) {
    const existing = chargeIdsByInvoiceId.get(release.invoiceId) ?? [];
    existing.push(release.chargeId);
    chargeIdsByInvoiceId.set(release.invoiceId, existing);
  }

  for (const [invoiceId, chargeIds] of chargeIdsByInvoiceId.entries()) {
    const invoice = await db.userInvoice.findUnique({
      where: { id: invoiceId },
      select: {
        id: true,
        status: true,
        discount: true,
        tax: true,
        amountPaid: true,
      },
    });

    if (!invoice || !['DRAFT', 'PENDING'].includes(invoice.status)) {
      continue;
    }

    await db.invoiceLineItem.deleteMany({
      where: {
        invoiceId,
        chargeId: { in: chargeIds },
      },
    });

    const remainingItems = await db.invoiceLineItem.findMany({
      where: { invoiceId },
      select: { amount: true },
    });

    if (
      remainingItems.length === 0 &&
      invoice.status === 'DRAFT' &&
      (invoice.amountPaid ?? 0) <= 0
    ) {
      await db.userInvoice.delete({
        where: { id: invoiceId },
      });
      continue;
    }

    const subtotal = Math.round(
      remainingItems.reduce((sum, item) => sum + item.amount, 0) * 100,
    ) / 100;
    const total = Math.round(
      Math.max(0, subtotal - (invoice.discount ?? 0) + (invoice.tax ?? 0)) * 100,
    ) / 100;
    const amountRemaining = Math.round(
      Math.max(0, total - (invoice.amountPaid ?? 0)) * 100,
    ) / 100;

    await db.userInvoice.update({
      where: { id: invoiceId },
      data: {
        subtotal,
        total,
        amountRemaining,
      },
    });
  }
}