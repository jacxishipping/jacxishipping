import { prisma } from '../src/lib/db';

async function main() {
  const dryRun = process.env.DRY_RUN !== '0';
  const invoices = await prisma.userInvoice.findMany({ include: { lineItems: true } });
  let repairedInvoices = 0;
  let removedLines = 0;
  let removedAmount = 0;

  for (const invoice of invoices) {
    const seen = new Map<string, (typeof invoice.lineItems)[number]>();
    const extras: string[] = [];

    for (const line of invoice.lineItems) {
      const description = line.description.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      const key = [line.shipmentId || '', description, line.amount.toFixed(2)].join('|');
      const existing = seen.get(key);

      if (!existing) {
        seen.set(key, line);
        continue;
      }

      if (existing.chargeId === null && line.chargeId !== null) {
        extras.push(existing.id);
        seen.set(key, line);
      } else {
        extras.push(line.id);
      }
    }

    if (extras.length === 0) continue;

    const removed = invoice.lineItems.filter((line) => extras.includes(line.id));

    if (dryRun) {
      repairedInvoices += 1;
      removedLines += extras.length;
      removedAmount += Math.round(removed.reduce((sum, line) => sum + line.amount, 0) * 100) / 100;
      continue;
    }

    await prisma.$transaction(async (tx) => {
      await tx.invoiceLineItem.deleteMany({ where: { id: { in: extras } } });
      const remaining = await tx.invoiceLineItem.findMany({
        where: { invoiceId: invoice.id },
        select: { amount: true },
      });

      const subtotal = Math.round(remaining.reduce((sum, line) => sum + line.amount, 0) * 100) / 100;
      const total = Math.round(Math.max(0, subtotal - (invoice.discount || 0) + (invoice.tax || 0)) * 100) / 100;
      const amountPaid = Math.round(Math.min(invoice.amountPaid || 0, total) * 100) / 100;
      const amountRemaining = Math.round(Math.max(0, total - amountPaid) * 100) / 100;
      const terminal = ['CANCELLED', 'VOID', 'REFUNDED'].includes(invoice.status);
      const status = terminal
        ? invoice.status
        : amountRemaining <= 0.005 && total > 0
        ? 'PAID'
        : amountPaid > 0
        ? 'PARTIALLY_PAID'
        : invoice.status;

      await tx.userInvoice.update({
        where: { id: invoice.id },
        data: {
          subtotal,
          discount: invoice.discount || 0,
          tax: invoice.tax || 0,
          total,
          amountPaid,
          amountRemaining,
          status,
          paidDate: status === 'PAID' ? (invoice.paidDate || new Date()) : null,
        },
      });
    });

    repairedInvoices += 1;
    removedLines += extras.length;
    removedAmount += Math.round(removed.reduce((sum, line) => sum + line.amount, 0) * 100) / 100;
  }

  console.log(JSON.stringify({ repairedInvoices, removedLines, removedAmount }, null, 2));
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
