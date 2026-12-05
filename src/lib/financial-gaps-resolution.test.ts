import { describe, it } from 'node:test';
import assert from 'node:assert';
import { recalculateUserLedgerBalances } from './user-ledger';
import { recalculateCompanyLedgerBalances } from './company-ledger';
import { invoiceLineItemMatchesLedgerEntry, normalizeInvoiceExpenseDescription, shouldPostInvoiceLineToLedger } from './invoice-ledger-sync';
import { OPEN_INVOICE_STATUSES, reconcileInvoicePaymentFields, TERMINAL_INVOICE_STATUSES } from './billing/invoice-status';
import { calculateInvoiceExpenseBalance } from './financial/invoice-balances';
import { syncShipmentPurchasePriceEntries } from './shipment-purchase-price';
import { normalizeRecordedPaymentMethod, validateRecordedPaymentAmount } from './financial/record-payment';
import { normalizePaymentMethod } from './billing/shipment-charges';

describe('Financial Ledger & Invoicing Gap Resolutions', () => {
  it('preserves supported recorded payment methods', () => {
    assert.strictEqual(normalizeRecordedPaymentMethod('CASH'), 'CASH');
    assert.strictEqual(normalizeRecordedPaymentMethod('CHECK'), 'CHECK');
    assert.strictEqual(normalizeRecordedPaymentMethod('WIRE'), 'WIRE_TRANSFER');
    assert.strictEqual(normalizeRecordedPaymentMethod('CREDIT_CARD'), 'CREDIT_CARD');
  });

  it('normalizes invoice refund methods without losing CASH or CHECK', () => {
    assert.strictEqual(normalizePaymentMethod('CASH'), 'CASH');
    assert.strictEqual(normalizePaymentMethod('CHECK'), 'CHECK');
  });

  it('rejects overpayments and accepts exact or partial category payments', () => {
    assert.strictEqual(validateRecordedPaymentAmount(150, 100), false);
    assert.strictEqual(validateRecordedPaymentAmount(100, 100), true);
    assert.strictEqual(validateRecordedPaymentAmount(75, 100), true);
  });

  it('includes partially paid invoices in shared open-invoice status lists', () => {
    assert.deepStrictEqual(
      OPEN_INVOICE_STATUSES,
      ['PENDING', 'SENT', 'PARTIALLY_PAID', 'OVERDUE'],
    );
  });

  it('enforces invoice payment invariants for paid, refunded, and open statuses', () => {
    assert.deepStrictEqual(reconcileInvoicePaymentFields('PAID', 500, 100), {
      amountPaid: 500,
      amountRemaining: 0,
      status: 'PAID',
    });
    assert.deepStrictEqual(reconcileInvoicePaymentFields('REFUNDED', 500, 100), {
      amountPaid: 0,
      amountRemaining: 0,
      status: 'REFUNDED',
    });
    assert.deepStrictEqual(reconcileInvoicePaymentFields('PENDING', 500, 600), {
      amountPaid: 500,
      amountRemaining: 0,
      status: 'PAID',
    });
  });

  it('excludes terminal invoice statuses from aging and open-balance sets', () => {
    assert.deepStrictEqual(TERMINAL_INVOICE_STATUSES, ['CANCELLED', 'VOID', 'REFUNDED']);
  });

  it('only posts non-purchase, non-discount manual invoice lines to the ledger', () => {
    assert.strictEqual(shouldPostInvoiceLineToLedger('SHIPPING_FEE'), true);
    assert.strictEqual(shouldPostInvoiceLineToLedger('PURCHASE_PRICE'), false);
    assert.strictEqual(shouldPostInvoiceLineToLedger('VEHICLE_PRICE'), false);
    assert.strictEqual(shouldPostInvoiceLineToLedger('DISCOUNT'), false);
  });

  it('calculates only the expense balance that an expenses payment may settle', () => {
    const balance = calculateInvoiceExpenseBalance({
      total: 500,
      amountPaid: 50,
      lineItems: [
        { type: 'PURCHASE_PRICE', amount: 400 },
        { type: 'SHIPPING_FEE', amount: 100 },
      ],
    });

    assert.strictEqual(balance, 50);
  });

  it('posts purchase debits and matching cash credits without duplicating due entries', async () => {
    const created: Array<{ type: string; amount: number; metadata: unknown }> = [];
    const fakeDb = {
      ledgerEntry: {
        findMany: async () => [],
        deleteMany: async () => ({ count: 0 }),
        create: async ({ data }: { data: { type: string; amount: number; metadata: unknown } }) => {
          created.push({ type: data.type, amount: data.amount, metadata: data.metadata });
          return { id: `entry-${created.length}`, ...data };
        },
      },
    };

    await syncShipmentPurchasePriceEntries(fakeDb as any, {
      shipmentId: 'ship-1',
      userId: 'user-1',
      purchasePriceAmount: 5000,
      serviceType: 'PURCHASE_AND_SHIPPING',
      vehicleLabel: '2020 Test Vehicle',
      actorUserId: 'admin-1',
      paymentMode: 'CASH',
    });

    assert.deepStrictEqual(created.map((entry) => [entry.type, entry.amount]), [
      ['DEBIT', 5000],
      ['CREDIT', 5000],
    ]);
  });

  it('user ledger recalculation correctly accumulates balances and batches updates', async () => {
    const entries = [
      { id: 'e1', type: 'DEBIT', amount: 500, balance: 0, metadata: {} },
      { id: 'e2', type: 'CREDIT', amount: 200, balance: 0, metadata: {} },
      { id: 'e3', type: 'CREDIT', amount: 200, balance: 0, metadata: { isPaymentAllocation: true } }, // Should be skipped
      { id: 'e4', type: 'DEBIT', amount: 150, balance: 0, metadata: {} },
    ];

    const updatedBalances: Record<string, number> = {};
    const fakeDb = {
      ledgerEntry: {
        findMany: async () => entries,
        update: async ({ where, data }: { where: { id: string }; data: { balance: number } }) => {
          updatedBalances[where.id] = data.balance;
          return { id: where.id, ...data };
        },
      },
    };

    const finalBalance = await recalculateUserLedgerBalances(fakeDb as any, 'user-1');

    // Running calculation:
    // e1: DEBIT 500 -> 500
    // e2: CREDIT 200 -> 300
    // e3: isPaymentAllocation -> skipped
    // e4: DEBIT 150 -> 450
    assert.strictEqual(finalBalance, 450);
    assert.strictEqual(updatedBalances['e1'], 500);
    assert.strictEqual(updatedBalances['e2'], 300);
    assert.strictEqual(updatedBalances['e3'], 300); // e3 gets updated to current running balance, but does not affect it
    assert.strictEqual(updatedBalances['e4'], 450);
  });

  it('skips zero-impact reversal markers when recalculating balances', async () => {
    const entries = [
      { id: 'r1', type: 'DEBIT', amount: 500, balance: 0, metadata: {} },
      { id: 'r2', type: 'CREDIT', amount: 0, balance: 0, metadata: { isReversal: true } },
      { id: 'r3', type: 'CREDIT', amount: 100, balance: 0, metadata: {} },
    ];

    const updatedBalances: Record<string, number> = {};
    const fakeDb = {
      ledgerEntry: {
        findMany: async () => entries,
        update: async ({ where, data }: { where: { id: string }; data: { balance: number } }) => {
          updatedBalances[where.id] = data.balance;
          return { id: where.id, ...data };
        },
      },
    };

    const finalBalance = await recalculateUserLedgerBalances(fakeDb as any, 'user-1');
    // DEBIT 500 -> 500; reversal marker ignored; CREDIT 100 -> 400.
    assert.strictEqual(finalBalance, 400);
    assert.strictEqual(updatedBalances['r2'], 500);
  });

  it('company ledger recalculation correctly accumulates balances and updates entries', async () => {
    const entries = [
      { id: 'c1', type: 'CREDIT', amount: 1200, balance: 0 },
      { id: 'c2', type: 'DEBIT', amount: 500, balance: 0 },
    ];

    const updatedBalances: Record<string, number> = {};
    const fakeDb = {
      companyLedgerEntry: {
        findMany: async () => entries,
        update: async ({ where, data }: { where: { id: string }; data: { balance: number } }) => {
          updatedBalances[where.id] = data.balance;
          return { id: where.id, ...data };
        },
      },
    };

    const finalBalance = await recalculateCompanyLedgerBalances(fakeDb as any, 'company-1');

    // CREDIT decreases balance (-1200), DEBIT increases balance (+500) -> -700
    assert.strictEqual(finalBalance, -700);
    assert.strictEqual(updatedBalances['c1'], -1200);
    assert.strictEqual(updatedBalances['c2'], -700);
  });

  it('invoice line item matcher normalizes descriptions and matches correctly', () => {
    const lineItem = {
      shipmentId: 'ship-1',
      description: 'Port Storage & Demurrage Fee',
      amount: 150.00,
    };

    const matchingLedgerEntry = {
      shipmentId: 'ship-1',
      description: 'port storage & demurrage fee',
      amount: 150.00,
    };

    const differentAmountEntry = {
      shipmentId: 'ship-1',
      description: 'port storage & demurrage fee',
      amount: 250.00,
    };

    assert.strictEqual(invoiceLineItemMatchesLedgerEntry(lineItem, matchingLedgerEntry), true);
    assert.strictEqual(invoiceLineItemMatchesLedgerEntry(lineItem, differentAmountEntry), false);
    assert.strictEqual(normalizeInvoiceExpenseDescription('Port Storage & Demurrage Fee!'), 'port storage demurrage fee');
  });
});
