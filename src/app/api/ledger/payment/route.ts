import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { z } from 'zod';
import { hasPermission } from '@/lib/rbac';
import { recalculateUserLedgerBalances } from '@/lib/user-ledger';
import { TransactionInfoType, PaymentMethod } from '@prisma/client';
import { sendLedgerTransactionEmail } from '@/lib/email';
import { roundToCents } from '@/lib/financial/money';
import { calculateInvoiceExpenseBalance } from '@/lib/financial/invoice-balances';
import { normalizeRecordedPaymentMethod, validateRecordedPaymentAmount } from '@/lib/financial/record-payment';

type PaymentCategory = 'PURCHASE_PRICE' | 'EXPENSES';

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {};
  }

  return value as Record<string, unknown>;
}

function resolveTransactionInfoType(paymentCategory: PaymentCategory): TransactionInfoType {
  return paymentCategory === 'PURCHASE_PRICE' ? 'CAR_PAYMENT' : 'SHIPPING_PAYMENT';
}

function matchesPaymentCategory(
  entry: {
    type: 'DEBIT' | 'CREDIT';
    transactionInfoType: 'CAR_PAYMENT' | 'SHIPPING_PAYMENT' | 'STORAGE_PAYMENT' | null;
    metadata: unknown;
  },
  paymentCategory: PaymentCategory,
) {
  const metadata = asRecord(entry.metadata);
  const isPaymentAllocation = metadata.isPaymentAllocation === true;

  if (paymentCategory === 'PURCHASE_PRICE') {
    if (isPaymentAllocation) {
      return metadata.paymentCategory === 'PURCHASE_PRICE' || entry.transactionInfoType === 'CAR_PAYMENT';
    }

    return metadata.isShipmentPurchasePrice === true || entry.transactionInfoType === 'CAR_PAYMENT';
  }

  if (isPaymentAllocation) {
    return metadata.paymentCategory === 'EXPENSES' || entry.transactionInfoType === 'SHIPPING_PAYMENT' || entry.transactionInfoType === 'STORAGE_PAYMENT';
  }

  return (
    metadata.isExpense === true ||
    metadata.pendingInvoice === true ||
    typeof metadata.expenseType === 'string'
  );
}

// Schema for recording a payment
const recordPaymentSchema = z.object({
  userId: z.string(),
  shipmentIds: z.array(z.string()).min(1),
  amount: z.number().positive(),
  paymentCategory: z.enum(['PURCHASE_PRICE', 'EXPENSES']).default('PURCHASE_PRICE'),
  paymentMethod: z.enum(['CASH', 'CHECK', 'CREDIT_CARD', 'DEBIT_CARD', 'BANK_TRANSFER', 'WIRE', 'WIRE_TRANSFER', 'PAYPAL', 'STRIPE']).optional().default('CASH'),
  invoiceId: z.string().nullable().optional(), // Phase 1: link payment to an invoice
  notes: z.string().optional(),
  // Idempotency key: client-supplied unique string (e.g. UUID). If the same key
  // is submitted twice, the second request returns the result of the first one
  // instead of double-applying the payment.
  idempotencyKey: z.string().min(8).max(128).optional(),
});

const paymentCategoryLabels: Record<PaymentCategory, string> = {
  PURCHASE_PRICE: 'Car Purchase Price',
  EXPENSES: 'Expenses',
} as const;

// POST - Record a payment from a user
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Only users with finance:manage can record payments
    if (!hasPermission(session.user.role, 'finance:manage')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const validatedData = recordPaymentSchema.parse(body);
    const transactionInfoType = resolveTransactionInfoType(validatedData.paymentCategory);

    // Replay an idempotent request before balance validation or ledger writes.
    if (validatedData.idempotencyKey) {
      const existingPayment = await prisma.payment.findFirst({
        where: { idempotencyKey: validatedData.idempotencyKey, userId: validatedData.userId },
        select: {
          id: true,
          amount: true,
          status: true,
          allocations: { select: { invoiceId: true, amount: true } },
        },
      });
      if (existingPayment) {
        return NextResponse.json({
          entry: { id: existingPayment.id, amount: existingPayment.amount, status: existingPayment.status },
          allocations: existingPayment.allocations,
          remainingAmount: 0,
          message: 'Payment already recorded (idempotent replay).',
        }, { status: 200 });
      }
    }

    // Validate that shipments exist and belong to the user
    const shipments = await prisma.shipment.findMany({
      where: {
        id: { in: validatedData.shipmentIds },
        userId: validatedData.userId,
      },
      select: {
        id: true,
        price: true,
        purchasePrice: true,
        vehicleMake: true,
        vehicleModel: true,
        vehicleVIN: true,
        paymentStatus: true,
        containerId: true,
      },
    });

    if (shipments.length !== validatedData.shipmentIds.length) {
      return NextResponse.json(
        { error: 'Some shipments not found or do not belong to this user' },
        { status: 400 }
      );
    }

    const shipmentLedgerEntries = await prisma.ledgerEntry.findMany({
      where: {
        shipmentId: { in: validatedData.shipmentIds },
      },
      select: {
        shipmentId: true,
        type: true,
        amount: true,
        transactionInfoType: true,
        metadata: true,
      },
    });

    // ⚡ Bolt: Replace O(n²) nested array iteration with O(n) hash map pre-calculation
    const totalsByShipment = new Map<string, { debit: number; credit: number }>();
    const categoryTotalsByShipment = new Map<string, { debit: number; credit: number }>();

    // Single O(N) pass to aggregate all totals
    for (const entry of shipmentLedgerEntries) {
      if (!entry.shipmentId) continue;

      const shipmentId = entry.shipmentId;

      // Update overall totals
      const totals = totalsByShipment.get(shipmentId) || { debit: 0, credit: 0 };
      if (entry.type === 'DEBIT') totals.debit += entry.amount;
      else if (entry.type === 'CREDIT') totals.credit += entry.amount;
      totalsByShipment.set(shipmentId, totals);

      // Update category totals
      if (matchesPaymentCategory(entry, validatedData.paymentCategory)) {
        const categoryTotals = categoryTotalsByShipment.get(shipmentId) || { debit: 0, credit: 0 };
        if (entry.type === 'DEBIT') categoryTotals.debit += entry.amount;
        else if (entry.type === 'CREDIT') categoryTotals.credit += entry.amount;
        categoryTotalsByShipment.set(shipmentId, categoryTotals);
      }
    }

    const shipmentDueMap = new Map<string, number>();
    const shipmentOverallDueMap = new Map<string, number>();

    for (const shipment of shipments) {
      // O(1) lookups instead of O(M) nested iterations
      const totals = totalsByShipment.get(shipment.id) || { debit: 0, credit: 0 };
      const categoryTotals = categoryTotalsByShipment.get(shipment.id) || { debit: 0, credit: 0 };

      shipmentDueMap.set(shipment.id, Math.max(0, categoryTotals.debit - categoryTotals.credit));
      shipmentOverallDueMap.set(shipment.id, Math.max(0, totals.debit - totals.credit));
    }

    const totalRemainingDue = Array.from(shipmentDueMap.values()).reduce((sum, value) => sum + value, 0);
    if (totalRemainingDue <= 0.001) {
      return NextResponse.json(
        { error: 'Selected shipment does not have any outstanding balance to pay' },
        { status: 400 }
      );
    }

    const paymentAmount = roundToCents(validatedData.amount);
    if (!validateRecordedPaymentAmount(paymentAmount, totalRemainingDue)) {
      return NextResponse.json({
        error: `Payment amount $${paymentAmount.toFixed(2)} exceeds the selected shipment ${validatedData.paymentCategory === 'PURCHASE_PRICE' ? 'purchase' : 'expense'} balance of $${roundToCents(totalRemainingDue).toFixed(2)}.`,
      }, { status: 400 });
    }

    // Get current balance for the user
    const latestEntry = await prisma.ledgerEntry.findFirst({
      where: { userId: validatedData.userId },
      orderBy: { transactionDate: 'desc' },
      select: { balance: true },
    });

    const currentBalance = latestEntry?.balance || 0;

    // Balance sign convention: positive balance = customer owes money (more DEBIT than CREDIT),
    // negative balance = customer has pre-deposited credit (more CREDIT than DEBIT).
    // A received payment must reduce what the customer owes, so it posts as CREDIT.
    const newBalance = currentBalance - paymentAmount;

    // Create a CREDIT ledger entry — recording the payment received from the customer.
    const shipmentInfo = shipments
      .map((s) => s.vehicleVIN || `${s.vehicleMake || ''} ${s.vehicleModel || ''}`.trim() || s.id)
      .join(', ');
    const paymentCategoryLabel = paymentCategoryLabels[validatedData.paymentCategory];
    const description = `${paymentCategoryLabel} payment received for shipment(s): ${shipmentInfo}`;

    const result = await prisma.$transaction(async (tx) => {
      // Create the Payment row (Phase 1) and link it to the invoice if provided.
      const payment = await tx.payment.create({
        data: {
          userId: validatedData.userId,
          shipmentId: validatedData.shipmentIds[0],
          invoiceId: validatedData.invoiceId ?? null,
          amount: paymentAmount,
          status: 'COMPLETED',
          method: normalizeRecordedPaymentMethod(validatedData.paymentMethod) as PaymentMethod,
          idempotencyKey: validatedData.idempotencyKey ?? null,
          metadata: {
            paymentCategory: validatedData.paymentCategory,
            paymentMethod: normalizeRecordedPaymentMethod(validatedData.paymentMethod),
            shipmentIds: validatedData.shipmentIds,
          },
        },
        select: { id: true },
      });

      const entry = await tx.ledgerEntry.create({
        data: {
          userId: validatedData.userId,
          description,
          type: 'CREDIT',
          transactionInfoType,
          amount: paymentAmount,
          balance: newBalance,
          createdBy: session.user.id as string,
          notes: validatedData.notes,
          metadata: {
            shipmentIds: validatedData.shipmentIds,
            paymentType: 'payment_received',
            paymentCategory: validatedData.paymentCategory,
            paymentMethod: validatedData.paymentMethod,
            paymentId: payment.id,
          },
        },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      });

      let remainingAmount = paymentAmount;
      const updatedShipments = [];
      const ledgerEntryCreations = [];
      const completedShipmentIds: string[] = [];
      const settledExpenseShipmentIds: string[] = [];
      const pendingShipmentIds: string[] = [];

      for (const shipment of shipments) {
        if (remainingAmount <= 0) break;

        const shipmentDue = shipmentDueMap.get(shipment.id) || 0;

        if (shipmentDue > 0) {
          const paymentForShipment = Math.min(remainingAmount, shipmentDue);
          remainingAmount -= paymentForShipment;

          ledgerEntryCreations.push({
            userId: validatedData.userId,
            shipmentId: shipment.id,
            description: `Payment applied to ${shipment.vehicleVIN ? `VIN ${shipment.vehicleVIN}` : `shipment ${shipment.id || ''}`}`,
            type: 'CREDIT' as const,
            transactionInfoType,
            amount: paymentForShipment,
            balance: newBalance,
            createdBy: session.user.id as string,
            notes: `Auto-applied from payment entry ${entry.id}`,
            metadata: {
              parentEntryId: entry.id,
              paymentType: 'applied',
              paymentCategory: validatedData.paymentCategory,
              isPaymentAllocation: true,
            },
          });

          const remainingAfterCategoryPayment = Math.max(0, shipmentDue - paymentForShipment);
          const overallRemainingAfterPayment = Math.max(
            0,
            (shipmentOverallDueMap.get(shipment.id) || 0) - paymentForShipment,
          );

          if (validatedData.paymentCategory === 'EXPENSES' && remainingAfterCategoryPayment <= 0.001) {
            settledExpenseShipmentIds.push(shipment.id);
          }

          if (overallRemainingAfterPayment <= 0.001) {
            completedShipmentIds.push(shipment.id);
          } else {
            pendingShipmentIds.push(shipment.id);
          }

          updatedShipments.push({
            id: shipment.id,
            paymentStatus: overallRemainingAfterPayment <= 0.001 ? 'COMPLETED' : 'PENDING',
            amountPaid: paymentForShipment,
            remainingDue: overallRemainingAfterPayment,
          });
        }
      }

      if (ledgerEntryCreations.length > 0) {
        await tx.ledgerEntry.createMany({
          data: ledgerEntryCreations,
        });
      }

      if (settledExpenseShipmentIds.length > 0) {
        await tx.shipmentCharge.updateMany({
          where: {
            shipmentId: { in: settledExpenseShipmentIds },
            category: {
              not: 'PURCHASE',
            },
            status: {
              not: 'VOID',
            },
          },
          data: {
            status: 'PAID',
            paidAt: new Date(),
          },
        });

        const pendingExpenseEntries = await tx.ledgerEntry.findMany({
          where: {
            userId: validatedData.userId,
            shipmentId: { in: settledExpenseShipmentIds },
            type: 'DEBIT',
            metadata: {
              path: ['pendingInvoice'],
              equals: true,
            },
          },
          select: {
            id: true,
            metadata: true,
          },
        });

        for (const pendingExpenseEntry of pendingExpenseEntries) {
          const metadata = asRecord(pendingExpenseEntry.metadata);
          await tx.ledgerEntry.update({
            where: { id: pendingExpenseEntry.id },
            data: {
              metadata: {
                ...metadata,
                pendingInvoice: false,
                paymentMethod: validatedData.paymentMethod,
                paymentReference: entry.id,
              },
            },
          });
        }
      }

      if (completedShipmentIds.length > 0) {
        await tx.shipment.updateMany({
          where: { id: { in: completedShipmentIds } },
          data: { paymentStatus: 'COMPLETED' },
        });

        await tx.shipmentCharge.updateMany({
          where: {
            shipmentId: { in: completedShipmentIds },
            status: {
              not: 'VOID',
            },
          },
          data: {
            status: 'PAID',
            paidAt: new Date(),
          },
        });
      }

      if (pendingShipmentIds.length > 0) {
        await tx.shipment.updateMany({
          where: { id: { in: pendingShipmentIds } },
          data: { paymentStatus: 'PENDING' },
        });
      }

      // Phase 1: create PaymentAllocation rows for each applicable invoice
      // and update amountPaid / amountRemaining without double-counting.
      // NOTE: Purchase price payments should NOT be allocated to invoices —
      // they settle the car purchase debt on the ledger, not the invoice.
      if (validatedData.paymentCategory !== 'PURCHASE_PRICE') {
        const shipmentContainerIds = shipments
          .map((s) => s.containerId)
          .filter((cid): cid is string => typeof cid === 'string' && Boolean(cid));

        const candidateInvoices = await tx.userInvoice.findMany({
          where: {
            userId: validatedData.userId,
            status: { in: ['DRAFT', 'PENDING', 'SENT', 'PARTIALLY_PAID', 'OVERDUE'] },
            OR: [
              ...(validatedData.invoiceId ? [{ id: validatedData.invoiceId }] : []),
              { shipmentId: { in: validatedData.shipmentIds } },
              ...(shipmentContainerIds.length > 0 ? [{ containerId: { in: shipmentContainerIds } }] : []),
            ],
          },
          select: {
            id: true,
            total: true,
            amountPaid: true,
            shipmentId: true,
            lineItems: { select: { type: true, amount: true } },
          },
          orderBy: { createdAt: 'asc' },
        });

        // If a specific invoice was requested, prioritize it first
        if (validatedData.invoiceId) {
          candidateInvoices.sort((a, b) =>
            a.id === validatedData.invoiceId ? -1 : b.id === validatedData.invoiceId ? 1 : 0
          );
        }

        let remainingPaymentForInvoices = paymentAmount;

        for (const inv of candidateInvoices) {
          if (remainingPaymentForInvoices <= 0) break;

          const currentPaid = inv.amountPaid ?? 0;
          const unpaid = validatedData.paymentCategory === 'EXPENSES'
            ? calculateInvoiceExpenseBalance({
                total: inv.total,
                amountPaid: currentPaid,
                lineItems: inv.lineItems,
              })
            : roundToCents(Math.max(0, inv.total - currentPaid));
          if (unpaid <= 0) continue;

          const appliedToInvoice = roundToCents(Math.min(remainingPaymentForInvoices, unpaid));
          remainingPaymentForInvoices = roundToCents(remainingPaymentForInvoices - appliedToInvoice);

          await tx.paymentAllocation.create({
            data: {
              paymentId: payment.id,
              invoiceId: inv.id,
              amount: appliedToInvoice,
            },
          });

          const newAmountPaid = roundToCents(currentPaid + appliedToInvoice);
          const newAmountRemaining = roundToCents(Math.max(0, inv.total - newAmountPaid));
          const isFullyPaid = newAmountRemaining <= 0.005;

          await tx.userInvoice.update({
            where: { id: inv.id },
            data: {
              amountPaid: newAmountPaid,
              amountRemaining: newAmountRemaining,
              ...(isFullyPaid
                ? {
                    status: 'PAID',
                    paidDate: new Date(),
                    paymentMethod: validatedData.paymentMethod,
                    paymentReference: entry.id,
                  }
                : {
                    // A partial payment leaves the invoice open; mark it so it
                    // shows correctly rather than staying "PENDING" with a balance.
                    status: 'PARTIALLY_PAID',
                  }),
            },
          });
        }
      }

      await recalculateUserLedgerBalances(tx, validatedData.userId);

      return {
        entry,
        updatedShipments,
        remainingAmount,
      };
    });

    if (result.entry.user?.email) {
      void sendLedgerTransactionEmail({
        to: result.entry.user.email,
        customerName: result.entry.user.name,
        direction: result.entry.type,
        amount: result.entry.amount,
        description: result.entry.description,
        balance: result.entry.balance,
        transactionDate: result.entry.transactionDate,
        notes: validatedData.notes,
      });
    }

    return NextResponse.json({
      entry: result.entry,
      updatedShipments: result.updatedShipments,
      remainingAmount: result.remainingAmount,
      message: result.remainingAmount > 0 
        ? 'Payment recorded. Some amount remains unapplied.'
        : 'Payment recorded and fully applied to shipments.',
    }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid data', details: error.issues },
        { status: 400 }
      );
    }
    console.error('Error recording payment:', error);
    return NextResponse.json(
      { error: 'Failed to record payment' },
      { status: 500 }
    );
  }
}
