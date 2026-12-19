import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { hasPermission } from '@/lib/rbac';
import { LineItemType, Prisma } from '@prisma/client';
import { z } from 'zod';
import { createInvoiceWithUniqueNumber, recalculateInvoiceTotal } from '@/lib/shipment-invoice';
import { roundToCents, sumCents } from '@/lib/financial/money';
import { createInvoiceAuditLogs } from '@/lib/entity-audit-history';
import { recalculateUserLedgerBalances } from '@/lib/user-ledger';
import { shouldPostInvoiceLineToLedger, syncInvoiceAdjustmentLedgerEntries } from '@/lib/invoice-ledger-sync';

const manualInvoiceLineItemSchema = z.object({
  description: z.string().min(1),
  type: z.string().optional(),
  quantity: z.number().min(0).optional(),
  unitPrice: z.number().finite().optional(),
  amount: z.number().finite(),
  shipmentId: z.string().nullable().optional(),
});

const manualInvoiceSchema = z.object({
  userId: z.string().min(1),
  containerId: z.string().nullable().optional(),
  shipmentId: z.string().nullable().optional(),
  dueDate: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  internalNotes: z.string().nullable().optional(),
  discount: z.number().finite().min(0).default(0),
  tax: z.number().finite().min(0).default(0),
  status: z.enum(['DRAFT', 'PENDING']).default('DRAFT'),
  lineItems: z.array(manualInvoiceLineItemSchema).default([]),
});

function coerceManualLineItemType(value: string | undefined): LineItemType {
  const normalized = (value ?? 'OTHER_FEE')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');

  const aliasMap: Record<string, LineItemType> = {
    SHIPPING: LineItemType.SHIPPING_FEE,
    SHIPPING_FEE: LineItemType.SHIPPING_FEE,
    INSURANCE: LineItemType.INSURANCE,
    CUSTOMS: LineItemType.CUSTOMS_FEE,
    CUSTOMS_FEE: LineItemType.CUSTOMS_FEE,
    STORAGE: LineItemType.STORAGE_FEE,
    STORAGE_FEE: LineItemType.STORAGE_FEE,
    HANDLING: LineItemType.HANDLING_FEE,
    HANDLING_FEE: LineItemType.HANDLING_FEE,
    OTHER: LineItemType.OTHER_FEE,
    OTHER_FEE: LineItemType.OTHER_FEE,
    DISCOUNT: LineItemType.DISCOUNT,
    VEHICLE: LineItemType.VEHICLE_PRICE,
    VEHICLE_PRICE: LineItemType.VEHICLE_PRICE,
    PURCHASE: LineItemType.PURCHASE_PRICE,
    PURCHASE_PRICE: LineItemType.PURCHASE_PRICE,
  };

  return aliasMap[normalized] ?? LineItemType.OTHER_FEE;
}

/**
 * POST /api/invoices
 * Create a manual (admin-authored) customer invoice.
 *
 * This is the endpoint the dashboard "New Invoice" page and the mobile app
 * POST to. Unlike /api/invoices/generate (which materialises invoices from
 * approved shipment charges), this creates a free-form invoice with explicit
 * line items. It never touches the shipment-charge lifecycle, so callers who
 * want charges auto-materialised should use /generate instead.
 */
export async function POST(req: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const actorId = session.user.id;
    if (!actorId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!hasPermission(session.user?.role, 'invoices:manage')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json();
    const validated = manualInvoiceSchema.parse(body);

    const customer = await prisma.user.findUnique({
      where: { id: validated.userId },
      select: { id: true, name: true, email: true },
    });
    if (!customer) {
      return NextResponse.json({ error: 'Customer not found' }, { status: 404 });
    }

    if (validated.containerId) {
      const container = await prisma.container.findUnique({
        where: { id: validated.containerId },
        select: { id: true },
      });
      if (!container) {
        return NextResponse.json({ error: 'Container not found' }, { status: 404 });
      }
    }

    if (validated.shipmentId) {
      const shipment = await prisma.shipment.findUnique({
        where: { id: validated.shipmentId },
        select: { id: true, userId: true },
      });
      if (!shipment) {
        return NextResponse.json({ error: 'Shipment not found' }, { status: 404 });
      }
      if (shipment.userId !== validated.userId) {
        return NextResponse.json(
          { error: 'The shipment does not belong to the selected customer' },
          { status: 400 },
        );
      }
    }

    const subtotal = sumCents(validated.lineItems.map((item) => item.amount));
    const discount = roundToCents(validated.discount);
    const tax = roundToCents(validated.tax);
    const total = recalculateInvoiceTotal(subtotal, discount, tax);
    if (total < 0) {
      return NextResponse.json({ error: 'Invoice total cannot be negative' }, { status: 400 });
    }

    const dueDate = validated.dueDate
      ? new Date(validated.dueDate)
      : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    const invoice = await prisma.$transaction(async (tx) => {
      const created = await createInvoiceWithUniqueNumber(
        tx,
        async (invoiceNumber) =>
          tx.userInvoice.create({
            data: {
              invoiceNumber,
              userId: validated.userId,
              containerId: validated.containerId ?? null,
              shipmentId: validated.shipmentId ?? null,
              status: validated.status,
              issueDate: new Date(),
              dueDate,
              subtotal,
              discount,
              tax,
              total,
              amountPaid: 0,
              amountRemaining: total,
              notes: validated.notes ?? null,
              internalNotes: validated.internalNotes ?? null,
              lineItems: {
                create: validated.lineItems.map((item) => {
                  const quantity = item.quantity ?? 1;
                  const amount = roundToCents(item.amount);
                  return {
                    description: item.description.trim(),
                    shipmentId: item.shipmentId ?? validated.shipmentId ?? null,
                    type: coerceManualLineItemType(item.type),
                    quantity,
                    unitPrice:
                      item.unitPrice !== undefined
                        ? item.unitPrice
                        : quantity > 0
                        ? amount / quantity
                        : amount,
                    amount,
                  };
                }),
              },
            },
            include: {
              user: { select: { id: true, name: true, email: true } },
              lineItems: true,
            },
          }),
        'INV',
      );

      for (const lineItem of created.lineItems) {
        if (!lineItem.shipmentId || !shouldPostInvoiceLineToLedger(lineItem.type)) {
          continue;
        }

        const amount = roundToCents(lineItem.amount);
        if (amount <= 0) continue;

        const pendingEntries = await tx.ledgerEntry.findMany({
          where: {
            userId: validated.userId,
            shipmentId: lineItem.shipmentId,
            type: 'DEBIT',
            metadata: { path: ['pendingInvoice'], equals: true },
          },
          select: { id: true, description: true, amount: true, metadata: true, shipmentId: true },
        });

        const matchingEntry = pendingEntries.find((entry) =>
          entry.description.trim().toLowerCase() === lineItem.description.trim().toLowerCase() &&
          Math.abs(entry.amount - amount) <= 0.01
        );

        if (matchingEntry) {
          await tx.ledgerEntry.update({
            where: { id: matchingEntry.id },
            data: {
              description: lineItem.description,
              amount,
              notes: validated.notes ?? null,
              metadata: {
                ...(matchingEntry.metadata && typeof matchingEntry.metadata === 'object' && !Array.isArray(matchingEntry.metadata)
                  ? (matchingEntry.metadata as Record<string, unknown>)
                  : {}),
                invoiceId: created.id,
                invoiceNumber: created.invoiceNumber,
                invoiceLineItemId: lineItem.id,
                pendingInvoice: true,
                isExpense: true,
                expenseType: lineItem.type,
                expenseSource: 'SHIPMENT',
                paymentMode: 'DUE',
              },
            },
          });
        } else {
          await tx.ledgerEntry.create({
            data: {
              userId: validated.userId,
              shipmentId: lineItem.shipmentId,
              description: lineItem.description,
              type: 'DEBIT',
              amount,
              balance: 0,
              createdBy: actorId,
              notes: validated.notes ?? null,
              metadata: {
                invoiceId: created.id,
                invoiceNumber: created.invoiceNumber,
                invoiceLineItemId: lineItem.id,
                pendingInvoice: true,
                isExpense: true,
                expenseType: lineItem.type,
                expenseSource: 'SHIPMENT',
                paymentMode: 'DUE',
              },
            },
          });
        }
      }

      // Line items post gross, so the discount/tax adjustments are posted
      // separately to keep the ledger equal to the invoice total.
      await syncInvoiceAdjustmentLedgerEntries(
        tx,
        { id: created.id, invoiceNumber: created.invoiceNumber, userId: validated.userId, notes: validated.notes ?? null },
        { discount, tax },
        actorId,
      );

      await recalculateUserLedgerBalances(tx, validated.userId);
      return created;
    });

    await createInvoiceAuditLogs([
      {
        invoiceId: invoice.id,
        action: 'INVOICE_CREATED',
        description: `Manual invoice ${invoice.invoiceNumber} created for ${customer.name ?? customer.email}`,
        performedBy: actorId,
        metadata: {
          userId: validated.userId,
          containerId: validated.containerId ?? null,
          shipmentId: validated.shipmentId ?? null,
          lineItemCount: validated.lineItems.length,
          source: 'manual',
        },
      },
    ]);

    return NextResponse.json({ invoice }, { status: 201 });
  } catch (error) {
    console.error('Error creating invoice:', error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid request data', details: error.issues },
        { status: 400 },
      );
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return NextResponse.json(
        { error: 'Could not allocate a unique invoice number — please retry' },
        { status: 409 },
      );
    }

    return NextResponse.json({ error: 'Failed to create invoice' }, { status: 500 });
  }
}

/**
 * GET /api/invoices
 * Get all invoices (admin) or user's invoices (regular user)
 */
export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status');
    const statusesParam = searchParams.get('statuses');
    const userId = searchParams.get('userId');
    const containerId = searchParams.get('containerId');
    const shipmentId = searchParams.get('shipmentId');
    const search = (searchParams.get('search') || '').trim();
    
    // Parse pagination parameters
    const limit = Math.min(parseInt(searchParams.get('limit') || '25'), 1000); // Max 1000
    const offset = parseInt(searchParams.get('offset') || '0');

    // Check if user is admin
    const canReadAllInvoices = hasPermission(session.user?.role, 'invoices:manage');

    // Build base where clause used for the overall invoice count.
    const baseWhere: any = {
      AND: [
        {
          OR: [
            { shipmentId: { not: null } },
            { containerId: { not: null } },
          ],
        },
      ],
    };

    if (!canReadAllInvoices) {
      baseWhere.AND.push({ userId: session.user.id });
    } else if (userId) {
      baseWhere.AND.push({ userId });
    }

    // Build where clause
    const where: any = {
      AND: [...baseWhere.AND],
    };

    if (status) {
      where.AND.push({ status });
    }

    if (statusesParam) {
      const statuses = statusesParam
        .split(',')
        .map((value) => value.trim().toUpperCase())
        .filter(Boolean);
      if (statuses.length > 0) {
        where.AND.push({ status: { in: statuses } });
      }
    }

    if (containerId) {
      where.AND.push({ containerId });
    }

    if (shipmentId) {
      where.AND.push({ shipmentId });
    }

    if (search) {
      // Include line-item descriptions/VINs and the invoice's direct shipment
      // (per-shipment invoices) — not just the container relation — so a VIN
      // search finds the shipment-scoped invoices it should.
      where.AND.push({
        OR: [
          { invoiceNumber: { contains: search, mode: 'insensitive' } },
          { user: { email: { contains: search, mode: 'insensitive' } } },
          { user: { name: { contains: search, mode: 'insensitive' } } },
          { container: { containerNumber: { contains: search, mode: 'insensitive' } } },
          { shipment: { vehicleVIN: { contains: search, mode: 'insensitive' } } },
          { shipment: { vehicleMake: { contains: search, mode: 'insensitive' } } },
          { shipment: { vehicleModel: { contains: search, mode: 'insensitive' } } },
          { lineItems: { some: { description: { contains: search, mode: 'insensitive' } } } },
          { lineItems: { some: { shipment: { vehicleVIN: { contains: search, mode: 'insensitive' } } } } },
          { lineItems: { some: { shipment: { vehicleMake: { contains: search, mode: 'insensitive' } } } } },
          { lineItems: { some: { shipment: { vehicleModel: { contains: search, mode: 'insensitive' } } } } },
        ],
      });
    }

    // Get invoices
    const [invoices, total, totalAll] = await Promise.all([
      prisma.userInvoice.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
            },
          },
          container: {
            select: {
              id: true,
              containerNumber: true,
              status: true,
            },
          },
          shipment: {
            select: {
              id: true,
              vehicleYear: true,
              vehicleMake: true,
              vehicleModel: true,
              vehicleVIN: true,
              vehicleColor: true,
              vehicleType: true,
            },
          },
          lineItems: {
            include: {
              shipment: {
                select: {
                  id: true,
                  vehicleMake: true,
                  vehicleModel: true,
                  vehicleYear: true,
                  vehicleVIN: true,
                },
              },
            },
          },
          _count: {
            select: {
              lineItems: true,
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
        take: limit,
        skip: offset,
      }),
      prisma.userInvoice.count({ where }),
      prisma.userInvoice.count({ where: baseWhere }),
    ]);

    // For cancelled (reversed) invoices, surface who reversed them and when from
    // the invoice audit log so the list can be used as a reversal log.
    const cancelledInvoiceIds = invoices
      .filter((invoice) => invoice.status === 'CANCELLED')
      .map((invoice) => invoice.id);
    const reversalMap = new Map<string, { reversedAt: Date; reversedBy: { id: string; name: string | null; email: string } }>();
    if (cancelledInvoiceIds.length > 0) {
      const cancellationLogs = await prisma.invoiceAuditLog.findMany({
        where: {
          invoiceId: { in: cancelledInvoiceIds },
          action: 'STATUS_CHANGE',
          newValue: 'CANCELLED',
        },
        orderBy: { timestamp: 'desc' },
      });
      const actorIds = Array.from(new Set(cancellationLogs.map((log) => log.performedBy)));
      const actors = actorIds.length
        ? await prisma.user.findMany({
            where: { id: { in: actorIds } },
            select: { id: true, name: true, email: true },
          })
        : [];
      const actorMap = new Map(actors.map((actor) => [actor.id, actor]));
      for (const log of cancellationLogs) {
        if (reversalMap.has(log.invoiceId)) continue;
        const actor = actorMap.get(log.performedBy);
        reversalMap.set(log.invoiceId, {
          reversedAt: log.timestamp,
          reversedBy: actor
            ? { id: actor.id, name: actor.name, email: actor.email }
            : { id: log.performedBy, name: null, email: log.performedBy },
        });
      }
    }

    const invoicesWithReversalInfo = invoices.map((invoice) => {
      if (invoice.status !== 'CANCELLED') return invoice;
      const reversal = reversalMap.get(invoice.id);
      return reversal ? { ...invoice, reversedAt: reversal.reversedAt, reversedBy: reversal.reversedBy } : invoice;
    });

    return NextResponse.json({
      invoices: invoicesWithReversalInfo,
      pagination: {
        total,
        totalAll,
        limit,
        offset,
        hasMore: offset + limit < total,
      },
    });

  } catch (error) {
    console.error('Error fetching invoices:', error);
    return NextResponse.json(
      { error: 'Failed to fetch invoices' },
      { status: 500 }
    );
  }
}
