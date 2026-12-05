import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { z } from 'zod';
import { hasPermission } from '@/lib/rbac';
import { recalculateUserLedgerBalances } from '@/lib/user-ledger';
import { roundToCents, computeCumulativeRefund } from '@/lib/financial/money';
import { normalizePaymentMethod } from '@/lib/billing/shipment-charges';
import { UserInvoiceStatus } from '@prisma/client';
import { reconcileInvoicePaymentFields } from '@/lib/billing/invoice-status';

/**
 * POST /api/invoices/[id]/refund
 *
 * Refund (partially or fully) a paid invoice. Creates a CREDIT ledger entry to
 * reverse the original payment and, when the invoice can be tied to a shipment,
 * a REFUNDED Payment row for the audit trail. The invoice transitions to
 * PARTIALLY_PAID or REFUNDED based on the *cumulative* amount refunded.
 *
 * The paired CREDIT ledger entries are the source of truth for how much has
 * already been refunded (they exist for every invoice, including container
 * invoices that have no single shipment). This makes the refund ceiling correct
 * across repeated refunds.
 *
 * Body:
 *   amount         number (required) – dollar amount to refund
 *   reason         string (optional)
 *   idempotencyKey string (optional, min 8, max 128)
 */
const refundSchema = z.object({
  amount: z.number().positive(),
  reason: z.string().max(500).optional(),
  idempotencyKey: z.string().min(8).max(128).optional(),
});

export async function POST(
  req: NextRequest,
  props: { params: Promise<{ id: string }> },
) {
  const params = await props.params;
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!hasPermission(session.user.role, 'finance:manage')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json();
    const validated = refundSchema.parse(body);
    const actorId = session.user.id as string;

    const invoice = await prisma.userInvoice.findUnique({
      where: { id: params.id },
      include: { lineItems: true },
    });

    if (!invoice) {
      return NextResponse.json({ error: 'Invoice not found' }, { status: 404 });
    }

    // Idempotency: a replayed request with the same key returns the original
    // outcome instead of posting a second CREDIT entry.
    if (validated.idempotencyKey) {
      const existingRefund = await prisma.ledgerEntry.findFirst({
        where: {
          userId: invoice.userId,
          type: 'CREDIT',
          metadata: { path: ['refundIdempotencyKey'], equals: validated.idempotencyKey },
        },
        select: { id: true, amount: true, metadata: true },
      });
      const existingMetadata = (existingRefund?.metadata ?? {}) as Record<string, unknown>;
      if (existingRefund && existingMetadata.invoiceId === invoice.id) {
        return NextResponse.json({
          message: 'Refund already recorded (idempotent replay).',
          invoiceId: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          refundAmount: existingRefund.amount,
          replayed: true,
        });
      }
    }

    const previousStatus = invoice.status as UserInvoiceStatus;

    // Only PAID or PARTIALLY_PAID invoices can be refunded.
    const refundableStatuses: UserInvoiceStatus[] = ['PAID', 'PARTIALLY_PAID'];
    if (!refundableStatuses.includes(previousStatus)) {
      return NextResponse.json(
        { error: `Invoice ${invoice.invoiceNumber} is ${previousStatus} and cannot be refunded.` },
        { status: 400 },
      );
    }

    const refundAmount = roundToCents(validated.amount);

    // Cumulative refund ceiling: prior refunds (recorded as refund CREDIT
    // ledger entries) + this refund must not exceed the invoice total. Comparing
    // just this request's amount to `total` (the old behaviour) let two 50%
    // refunds each pass while together exceeding the invoice.
    const priorRefundEntries = await prisma.ledgerEntry.findMany({
      where: {
        userId: invoice.userId,
        type: 'CREDIT',
        metadata: { path: ['paymentType'], equals: 'refund' },
      },
      select: { amount: true, metadata: true },
    });
    const alreadyRefunded = roundToCents(
      priorRefundEntries
        .filter((entry) => {
          const meta = (entry.metadata ?? {}) as Record<string, unknown>;
          return meta.invoiceId === invoice.id;
        })
        .reduce((sum, entry) => sum + entry.amount, 0),
    );
    const refundResult = computeCumulativeRefund(invoice.total, alreadyRefunded, refundAmount);

    if (!refundResult.allowed) {
      return NextResponse.json(
        {
          error: `Refund amount $${refundAmount.toFixed(2)} exceeds the refundable balance $${refundResult.remaining.toFixed(2)} (total $${invoice.total.toFixed(2)}, already refunded $${alreadyRefunded.toFixed(2)}).`,
        },
        { status: 400 },
      );
    }

    const cumulativeRefunded = refundResult.cumulativeRefunded;
    const willBeFullyRefunded = refundResult.fullyRefunded;
    // Payment.shipmentId is required; container invoices may not reference one.
    const refundShipmentId =
      invoice.shipmentId ?? invoice.lineItems.find((li) => li.shipmentId)?.shipmentId ?? null;

    await prisma.$transaction(async (tx) => {
      // 1. Post a CREDIT ledger entry reversing the refund amount. The CREDIT
      //    reduces what the customer owes (i.e. gives credit back). Balance is a
      //    placeholder corrected by the recalculation below.
      await tx.ledgerEntry.create({
        data: {
          userId: invoice.userId,
          description: `Refund of ${invoice.invoiceNumber} — ${validated.reason ?? 'customer refund'}`,
          type: 'CREDIT',
          amount: refundAmount,
          balance: 0,
          createdBy: actorId,
          metadata: {
            invoiceId: invoice.id,
            invoiceNumber: invoice.invoiceNumber,
            refundOf: invoice.invoiceNumber,
            refundReason: validated.reason ?? null,
            paymentType: 'refund',
            ...(validated.idempotencyKey ? { refundIdempotencyKey: validated.idempotencyKey } : {}),
          },
        },
      });

      // 2. Record the refund as a Payment when the invoice can be tied to a
      //    shipment, so it is visible in payment history and refund reporting.
      if (refundShipmentId) {
        await tx.payment.create({
          data: {
            userId: invoice.userId,
            shipmentId: refundShipmentId,
            invoiceId: invoice.id,
            amount: refundAmount,
            status: 'REFUNDED',
            method: normalizePaymentMethod(invoice.paymentMethod),
            idempotencyKey: validated.idempotencyKey ?? null,
            refundedAt: new Date(),
            refundReason: validated.reason ?? null,
            metadata: {
              refundOfInvoice: invoice.id,
              refundOfInvoiceNumber: invoice.invoiceNumber,
              cumulativeRefunded,
              paymentType: 'refund',
            },
          },
        });
      }

      // 3. Update the invoice: status + amountPaid/amountRemaining. amountPaid
      //    represents the net amount the customer has paid after refunds.
      const newAmountPaid = roundToCents(Math.max(0, (invoice.amountPaid ?? 0) - refundAmount));
      const reconciled = reconcileInvoicePaymentFields(
        willBeFullyRefunded ? 'REFUNDED' : 'PARTIALLY_PAID',
        invoice.total,
        newAmountPaid,
      );
      const newStatus: UserInvoiceStatus = reconciled.status;

      await tx.userInvoice.update({
        where: { id: invoice.id },
        data: {
          status: newStatus,
          amountPaid: reconciled.amountPaid,
          amountRemaining: reconciled.amountRemaining,
          paidDate: willBeFullyRefunded ? null : invoice.paidDate,
        },
      });

      // 4. Recalculate running ledger balances so the credit is reflected.
      await recalculateUserLedgerBalances(tx, invoice.userId);
    });

    return NextResponse.json({
      invoiceId: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      refundAmount,
      cumulativeRefunded,
      reason: validated.reason ?? null,
      status: willBeFullyRefunded ? 'REFUNDED' : 'PARTIALLY_PAID',
      message: willBeFullyRefunded
        ? `Invoice ${invoice.invoiceNumber} fully refunded.`
        : `Partial refund of $${refundAmount.toFixed(2)} recorded against ${invoice.invoiceNumber}.`,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid data', details: error.issues }, { status: 400 });
    }
    console.error('Error processing invoice refund:', error);
    return NextResponse.json({ error: 'Failed to process invoice refund' }, { status: 500 });
  }
}
