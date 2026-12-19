import assert from 'node:assert/strict';
import test from 'node:test';
import type { Prisma } from '@prisma/client';
import { syncInvoiceAdjustmentLedgerEntries } from './invoice-ledger-sync';

type FakeEntry = {
  id: string;
  amount: number;
  type: string;
  description: string;
  metadata: Record<string, unknown>;
};

function createFakeTx() {
  const entries: FakeEntry[] = [];
  let sequence = 0;

  const tx = {
    ledgerEntry: {
      findMany: async ({ where }: { where: { metadata: { equals: string } } }) =>
        entries.filter((entry) => entry.metadata.invoiceId === where.metadata.equals),
      create: async ({ data }: { data: Omit<FakeEntry, 'id'> }) => {
        const entry = { ...data, id: `le-${++sequence}` };
        entries.push(entry);
        return entry;
      },
      update: async ({ where, data }: { where: { id: string }; data: Partial<FakeEntry> }) => {
        const entry = entries.find((candidate) => candidate.id === where.id);
        if (!entry) throw new Error('missing entry');
        Object.assign(entry, data);
        return entry;
      },
      delete: async ({ where }: { where: { id: string } }) => {
        const index = entries.findIndex((candidate) => candidate.id === where.id);
        if (index >= 0) entries.splice(index, 1);
      },
    },
  };

  return { entries, tx: tx as unknown as Prisma.TransactionClient };
}

const invoice = { id: 'inv-1', invoiceNumber: 'INV-1', userId: 'user-1', notes: null };

test('posts a discount as a credit and tax as a debit', async () => {
  const { entries, tx } = createFakeTx();
  await syncInvoiceAdjustmentLedgerEntries(tx, invoice, { discount: 100.01, tax: 20 }, 'actor');

  assert.equal(entries.length, 2);
  const discount = entries.find((entry) => entry.metadata.invoiceAdjustment === 'DISCOUNT');
  const tax = entries.find((entry) => entry.metadata.invoiceAdjustment === 'TAX');
  assert.equal(discount?.type, 'CREDIT');
  assert.equal(discount?.amount, 100.01);
  assert.equal(tax?.type, 'DEBIT');
  assert.equal(tax?.amount, 20);
});

test('is idempotent and updates amounts in place', async () => {
  const { entries, tx } = createFakeTx();
  await syncInvoiceAdjustmentLedgerEntries(tx, invoice, { discount: 50, tax: 10 }, 'actor');
  await syncInvoiceAdjustmentLedgerEntries(tx, invoice, { discount: 50, tax: 10 }, 'actor');
  assert.equal(entries.length, 2);

  await syncInvoiceAdjustmentLedgerEntries(tx, invoice, { discount: 75, tax: 0 }, 'actor');
  assert.equal(entries.length, 1);
  assert.equal(entries[0].amount, 75);
});

test('removes adjustments when they become zero', async () => {
  const { entries, tx } = createFakeTx();
  await syncInvoiceAdjustmentLedgerEntries(tx, invoice, { discount: 30, tax: 5 }, 'actor');
  await syncInvoiceAdjustmentLedgerEntries(tx, invoice, { discount: 0, tax: 0 }, 'actor');
  assert.equal(entries.length, 0);
});
