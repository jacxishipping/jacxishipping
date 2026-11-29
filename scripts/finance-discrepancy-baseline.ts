import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';

type Status = 'pass' | 'findings' | 'needs_decision' | 'schema_gap' | 'error';
type Classification = 'confirmed_structural_inconsistency' | 'reconciliation_candidate' | 'informational_boundary';

type Check = {
  ruleId: string;
  gapIds: string[];
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
  classification: Classification;
  scope: string;
  currency: string;
  reason?: string;
  required: string[];
  sql: string;
};

const migrationsPath = path.join(process.cwd(), 'prisma', 'migrations');
const migrationDirectories = readdirSync(migrationsPath, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();
const sourceRevision = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const schemaVersion = migrationDirectories[migrationDirectories.length - 1] ?? 'unknown';
const sampleLimit = 10;
const sourceFingerprint = (() => {
  const hash = createHash('sha256');
  const sourceFiles = [
    'package.json',
    'prisma/schema.prisma',
    'scripts/finance-discrepancy-baseline.ts',
    ...migrationDirectories.map((directory) => `prisma/migrations/${directory}/migration.sql`),
  ].sort();
  for (const file of sourceFiles) {
    hash.update(file).update('\0').update(readFileSync(path.join(process.cwd(), file))).update('\0');
  }
  return hash.digest('hex');
})();

const checks: Check[] = [
  {
    ruleId: 'FIN-CHARGE-SOURCE-DUPLICATE', gapIds: ['G01', 'G13'], severity: 'high',
    classification: 'reconciliation_candidate', scope: 'active charges by source identity', currency: 'per currency',
    reason: 'Repeated non-null source IDs may represent duplicate active charges; legitimate revisions require review.',
    required: ['ShipmentCharge.id', 'ShipmentCharge.shipmentId', 'ShipmentCharge.sourceType', 'ShipmentCharge.sourceId', 'ShipmentCharge.status', 'ShipmentCharge.currency'],
    sql: `SELECT COUNT(*)::bigint AS count,
                 COALESCE(jsonb_agg(jsonb_build_object('sourceType', grouped."sourceType", 'sourceId', grouped."sourceId", 'shipmentId', grouped."shipmentId", 'count', grouped.n) ORDER BY grouped."sourceType", grouped."sourceId", grouped."shipmentId") FILTER (WHERE grouped.sample_rank <= ${sampleLimit}), '[]'::jsonb) AS samples
          FROM (SELECT "sourceType", "sourceId", "shipmentId", COUNT(*) AS n,
                       ROW_NUMBER() OVER (ORDER BY "sourceType", "sourceId", "shipmentId") AS sample_rank
                FROM "ShipmentCharge" WHERE "sourceId" IS NOT NULL AND "status" <> 'VOID'
                GROUP BY "sourceType", "sourceId", "shipmentId" HAVING COUNT(*) > 1) grouped`,
  },
  {
    ruleId: 'FIN-CHARGE-CONTAINER-OVERLAP', gapIds: ['G01'], severity: 'high',
    classification: 'reconciliation_candidate', scope: 'same-shipment ledger/container charges', currency: 'per currency',
    reason: 'Equal ledger and container-allocation amounts can be coincidental; the sample is not proof of duplicate billing.',
    required: ['ShipmentCharge.id', 'ShipmentCharge.shipmentId', 'ShipmentCharge.sourceType', 'ShipmentCharge.status', 'ShipmentCharge.totalAmount', 'ShipmentCharge.currency'],
    sql: `SELECT COUNT(*)::bigint AS count,
                 COALESCE(jsonb_agg(jsonb_build_object('ledgerChargeId', pairs.ledger_id, 'allocationChargeId', pairs.allocation_id, 'shipmentId', pairs."shipmentId", 'amount', pairs.amount, 'currency', pairs.currency) ORDER BY pairs.ledger_id, pairs.allocation_id) FILTER (WHERE pairs.sample_rank <= ${sampleLimit}), '[]'::jsonb) AS samples
          FROM (SELECT ledger.id AS ledger_id, allocation.id AS allocation_id, ledger."shipmentId",
                       ledger."totalAmount" AS amount, ledger.currency,
                       ROW_NUMBER() OVER (ORDER BY ledger.id, allocation.id) AS sample_rank
                FROM "ShipmentCharge" ledger JOIN "ShipmentCharge" allocation
                  ON allocation."shipmentId" = ledger."shipmentId"
                 AND allocation.currency = ledger.currency
                 AND allocation."totalAmount" = ledger."totalAmount"
                WHERE ledger."sourceType" = 'LEDGER_ENTRY'
                  AND allocation."sourceType" = 'CONTAINER_ALLOCATION'
                  AND ledger."status" <> 'VOID' AND allocation."status" <> 'VOID') pairs`,
  },
  {
    ruleId: 'FIN-INVOICE-ARITHMETIC', gapIds: ['G18', 'G02', 'G04'], severity: 'high',
    classification: 'confirmed_structural_inconsistency', scope: 'customer invoices', currency: 'per invoice currency',
    reason: 'Line sum, subtotal, discount/tax/total arithmetic, and stored payment residual disagree beyond one cent.',
    required: ['UserInvoice.id', 'UserInvoice.currency', 'UserInvoice.subtotal', 'UserInvoice.discount', 'UserInvoice.tax', 'UserInvoice.total', 'UserInvoice.amountPaid', 'UserInvoice.amountRemaining', 'InvoiceLineItem.id', 'InvoiceLineItem.invoiceId', 'InvoiceLineItem.amount'],
    sql: `WITH line_sums AS (SELECT "invoiceId", SUM(amount) AS line_sum FROM "InvoiceLineItem" GROUP BY "invoiceId"),
          bad AS (SELECT i.id, i.currency, COALESCE(s.line_sum, 0) AS line_sum, i.subtotal, i.total, i."amountPaid", i."amountRemaining"
                  FROM "UserInvoice" i LEFT JOIN line_sums s ON s."invoiceId" = i.id
                  WHERE ABS(COALESCE(s.line_sum, 0) - i.subtotal) > 0.01
                     OR ABS(i.subtotal - i.discount + i.tax - i.total) > 0.01
                     OR ABS(i.total - i."amountPaid" - i."amountRemaining") > 0.01)
          SELECT COUNT(*)::bigint AS count,
                 COALESCE(jsonb_agg(jsonb_build_object('invoiceId', bad.id, 'currency', bad.currency, 'lineSum', bad.line_sum, 'subtotal', bad.subtotal, 'total', bad.total, 'amountPaid', bad."amountPaid", 'amountRemaining', bad."amountRemaining") ORDER BY bad.id) FILTER (WHERE bad.sample_rank <= ${sampleLimit}), '[]'::jsonb) AS samples
          FROM (SELECT bad.*, ROW_NUMBER() OVER (ORDER BY bad.id) AS sample_rank FROM bad) bad`,
  },
  {
    ruleId: 'FIN-PAID-INVOICE-WITHOUT-APPLICATION', gapIds: ['G02', 'G05', 'G06', 'G18'], severity: 'high',
    classification: 'reconciliation_candidate', scope: 'customer invoices and recorded payment applications', currency: 'per invoice currency',
    reason: 'No application row is not proof that cash was not received; historical and ledger-only receipts require source review.',
    required: ['UserInvoice.id', 'UserInvoice.status', 'UserInvoice.total', 'UserInvoice.amountPaid', 'UserInvoice.currency', 'PaymentAllocation.id', 'PaymentAllocation.invoiceId', 'Payment.status', 'Payment.refundedAt', 'Payment.refundOfPaymentId'],
    sql: `WITH paid AS (SELECT i.id, i.currency, i.total, i."amountPaid", COALESCE(SUM(a.amount) FILTER (WHERE p.status = 'COMPLETED' AND p."refundedAt" IS NULL AND p."refundOfPaymentId" IS NULL), 0) AS applied
                       FROM "UserInvoice" i LEFT JOIN "PaymentAllocation" a ON a."invoiceId" = i.id
                       LEFT JOIN "Payment" p ON p.id = a."paymentId"
                       WHERE i.status::text = 'PAID' AND i.total > 0 GROUP BY i.id HAVING COALESCE(SUM(a.amount) FILTER (WHERE p.status::text = 'COMPLETED' AND p."refundedAt" IS NULL AND p."refundOfPaymentId" IS NULL), 0) = 0),
          ranked AS (SELECT paid.*, ROW_NUMBER() OVER (ORDER BY paid.id) AS sample_rank FROM paid)
          SELECT COUNT(*)::bigint AS count,
                 COALESCE(jsonb_agg(jsonb_build_object('invoiceId', id, 'currency', currency, 'total', total, 'amountPaid', "amountPaid") ORDER BY id) FILTER (WHERE sample_rank <= ${sampleLimit}), '[]'::jsonb) AS samples
          FROM ranked`,
  },
  {
    ruleId: 'FIN-INVOICE-STATUS-RESIDUAL', gapIds: ['G02', 'G04', 'G18'], severity: 'high',
    classification: 'reconciliation_candidate', scope: 'invoice status compared with recorded residuals', currency: 'per invoice currency',
    reason: 'Legacy status-only transitions and unlinked deposits can make status differ from recorded paid/remaining amounts.',
    required: ['UserInvoice.id', 'UserInvoice.status', 'UserInvoice.total', 'UserInvoice.amountPaid', 'UserInvoice.amountRemaining', 'UserInvoice.currency'],
    sql: `WITH bad AS (
            SELECT id, currency, status, total, "amountPaid", "amountRemaining" FROM "UserInvoice"
            WHERE total > 0 AND ((status::text = 'PAID' AND ABS("amountRemaining") > 0.01)
               OR (status::text = 'PARTIALLY_PAID' AND ("amountPaid" <= 0 OR "amountRemaining" <= 0)))),
          ranked AS (SELECT bad.*, ROW_NUMBER() OVER (ORDER BY bad.id) AS sample_rank FROM bad)
          SELECT COUNT(*)::bigint AS count,
                 COALESCE(jsonb_agg(jsonb_build_object('invoiceId', id, 'currency', currency, 'status', status, 'total', total, 'amountPaid', "amountPaid", 'amountRemaining', "amountRemaining") ORDER BY id) FILTER (WHERE sample_rank <= ${sampleLimit}), '[]'::jsonb) AS samples
          FROM ranked`,
  },
  {
    ruleId: 'FIN-CHARGE-MULTIPLE-ACTIVE-INVOICES', gapIds: ['G01', 'G07', 'G18'], severity: 'high',
    classification: 'reconciliation_candidate', scope: 'charge-linked non-void/non-cancelled invoice lines', currency: 'per charge currency',
    reason: 'A charge linked to multiple non-void documents is a duplicate candidate; revisions/credits may be legitimate.',
    required: ['InvoiceLineItem.id', 'InvoiceLineItem.chargeId', 'InvoiceLineItem.invoiceId', 'UserInvoice.id', 'UserInvoice.status'],
    sql: `WITH bad AS (SELECT line."chargeId", COUNT(DISTINCT line."invoiceId") AS invoice_count
                      FROM "InvoiceLineItem" line JOIN "UserInvoice" invoice ON invoice.id = line."invoiceId"
                      WHERE line."chargeId" IS NOT NULL AND invoice.status::text NOT IN ('VOID', 'CANCELLED', 'REFUNDED')
                      GROUP BY line."chargeId" HAVING COUNT(DISTINCT line."invoiceId") > 1),
          ranked AS (SELECT bad.*, ROW_NUMBER() OVER (ORDER BY "chargeId") AS sample_rank FROM bad)
          SELECT COUNT(*)::bigint AS count,
                 COALESCE(jsonb_agg(jsonb_build_object('chargeId', "chargeId", 'invoiceCount', invoice_count) ORDER BY "chargeId") FILTER (WHERE sample_rank <= ${sampleLimit}), '[]'::jsonb) AS samples
          FROM ranked`,
  },
  {
    ruleId: 'FIN-INVOICE-APPLICATION-DRIFT', gapIds: ['G02', 'G06', 'G18'], severity: 'high',
    classification: 'reconciliation_candidate', scope: 'invoice amountPaid versus payment allocations', currency: 'per invoice currency',
    reason: 'Stored legacy paid amounts may predate application records; candidate results are not instructions to alter balances.',
    required: ['UserInvoice.id', 'UserInvoice.amountPaid', 'UserInvoice.currency', 'PaymentAllocation.id', 'PaymentAllocation.invoiceId', 'PaymentAllocation.amount', 'Payment.status', 'Payment.refundedAt', 'Payment.refundOfPaymentId'],
    sql: `WITH applied AS (SELECT i.id, i.currency, i."amountPaid", COALESCE(SUM(a.amount) FILTER (WHERE p.status = 'COMPLETED' AND p."refundedAt" IS NULL AND p."refundOfPaymentId" IS NULL), 0) AS applied
                         FROM "UserInvoice" i LEFT JOIN "PaymentAllocation" a ON a."invoiceId" = i.id
                         LEFT JOIN "Payment" p ON p.id = a."paymentId"
                         GROUP BY i.id HAVING ABS(i."amountPaid" - COALESCE(SUM(a.amount) FILTER (WHERE p.status::text = 'COMPLETED' AND p."refundedAt" IS NULL AND p."refundOfPaymentId" IS NULL), 0)) > 0.01),
          ranked AS (SELECT applied.*, ROW_NUMBER() OVER (ORDER BY applied.id) AS sample_rank FROM applied)
          SELECT COUNT(*)::bigint AS count,
                 COALESCE(jsonb_agg(jsonb_build_object('invoiceId', id, 'currency', currency, 'amountPaid', "amountPaid", 'applied', applied) ORDER BY id) FILTER (WHERE sample_rank <= ${sampleLimit}), '[]'::jsonb) AS samples
          FROM ranked`,
  },
  {
    ruleId: 'FIN-PAYMENT-OVERALLOCATED', gapIds: ['G02', 'G06'], severity: 'high',
    classification: 'confirmed_structural_inconsistency', scope: 'payment allocations', currency: 'payment currency',
    reason: 'Recorded invoice applications exceed the associated payment amount by more than one cent.',
    required: ['Payment.id', 'Payment.amount', 'Payment.currency', 'PaymentAllocation.id', 'PaymentAllocation.paymentId', 'PaymentAllocation.amount'],
    sql: `WITH applied AS (SELECT p.id, p.currency, p.amount, SUM(a.amount) AS allocated
                         FROM "Payment" p JOIN "PaymentAllocation" a ON a."paymentId" = p.id
                         WHERE p.status::text = 'COMPLETED' AND p."refundedAt" IS NULL AND p."refundOfPaymentId" IS NULL
                         GROUP BY p.id HAVING SUM(a.amount) > p.amount + 0.01),
          ranked AS (SELECT applied.*, ROW_NUMBER() OVER (ORDER BY applied.id) AS sample_rank FROM applied)
          SELECT COUNT(*)::bigint AS count,
                 COALESCE(jsonb_agg(jsonb_build_object('paymentId', id, 'currency', currency, 'amount', amount, 'allocated', allocated) ORDER BY id) FILTER (WHERE sample_rank <= ${sampleLimit}), '[]'::jsonb) AS samples
          FROM ranked`,
  },
  {
    ruleId: 'FIN-REFUND-LINK-AND-CUMULATIVE-CAP', gapIds: ['G03', 'G18'], severity: 'high',
    classification: 'reconciliation_candidate', scope: 'Payment.refundOfPaymentId references, party/currency identity, and cumulative linked refund amount', currency: 'per original payment currency',
    reason: 'Refund rows and statuses are not a complete cash-refund journal; these are candidates requiring approval/reference review, not a refundable-entitlement calculation.',
    required: ['Payment.id', 'Payment.refundOfPaymentId', 'Payment.userId', 'Payment.amount', 'Payment.currency', 'Payment.status'],
    sql: `WITH refund_payments AS (
            SELECT id, "refundOfPaymentId", "userId", amount, currency, status
            FROM "Payment" WHERE "refundOfPaymentId" IS NOT NULL
              AND status::text IN ('COMPLETED', 'PARTIALLY_REFUNDED', 'REFUNDED')),
          orphaned AS (
            SELECT 'missing_original_payment' AS issue, refund.id AS evidence_id, refund."refundOfPaymentId" AS related_id
            FROM refund_payments refund LEFT JOIN "Payment" original ON original.id = refund."refundOfPaymentId"
            WHERE original.id IS NULL),
          over_cap AS (
            SELECT 'cumulative_refund_exceeds_original' AS issue, original.id AS evidence_id, original.id AS related_id
            FROM "Payment" original JOIN refund_payments refund ON refund."refundOfPaymentId" = original.id
            GROUP BY original.id, original.amount
            HAVING SUM(refund.amount) > original.amount + 0.01),
          identity_mismatch AS (
            SELECT 'refund_party_or_currency_mismatch' AS issue, refund.id AS evidence_id, original.id AS related_id
            FROM refund_payments refund JOIN "Payment" original ON original.id = refund."refundOfPaymentId"
            WHERE refund."userId" <> original."userId" OR refund.currency <> original.currency),
          bad AS (SELECT * FROM orphaned UNION ALL SELECT * FROM over_cap UNION ALL SELECT * FROM identity_mismatch),
          ranked AS (SELECT bad.*, ROW_NUMBER() OVER (ORDER BY issue, evidence_id, related_id) AS sample_rank FROM bad)
          SELECT COUNT(*)::bigint AS count,
                 COALESCE(jsonb_agg(jsonb_build_object('issue', issue, 'evidenceId', evidence_id, 'relatedId', related_id) ORDER BY issue, evidence_id, related_id) FILTER (WHERE sample_rank <= ${sampleLimit}), '[]'::jsonb) AS samples
          FROM ranked`,
  },
  {
    ruleId: 'FIN-COMPLETED-RECEIPT-UNAPPLIED', gapIds: ['G02', 'G05', 'G06'], severity: 'medium',
    classification: 'reconciliation_candidate', scope: 'completed payments versus invoice allocations', currency: 'payment currency',
    reason: 'A receipt may be a valid deposit or unapplied customer credit; a missing invoice allocation alone is not an error.',
    required: ['Payment.id', 'Payment.status', 'Payment.amount', 'Payment.currency', 'PaymentAllocation.id', 'PaymentAllocation.paymentId', 'PaymentAllocation.amount'],
    sql: `WITH bad AS (SELECT p.id, p.currency, p.amount, COALESCE(SUM(a.amount), 0) AS allocated
                      FROM "Payment" p LEFT JOIN "PaymentAllocation" a ON a."paymentId" = p.id
                      WHERE p.status::text = 'COMPLETED' AND p."refundedAt" IS NULL AND p."refundOfPaymentId" IS NULL GROUP BY p.id
                      HAVING COALESCE(SUM(a.amount), 0) < p.amount - 0.01),
          ranked AS (SELECT bad.*, ROW_NUMBER() OVER (ORDER BY bad.id) AS sample_rank FROM bad)
          SELECT COUNT(*)::bigint AS count,
                 COALESCE(jsonb_agg(jsonb_build_object('paymentId', id, 'currency', currency, 'amount', amount, 'allocated', allocated) ORDER BY id) FILTER (WHERE sample_rank <= ${sampleLimit}), '[]'::jsonb) AS samples
          FROM ranked`,
  },
  {
    ruleId: 'FIN-PAYMENT-INVOICE-OWNER-MISMATCH', gapIds: ['G06', 'G17'], severity: 'high',
    classification: 'confirmed_structural_inconsistency', scope: 'payment allocation customer ownership', currency: 'per payment currency',
    reason: 'The payment customer and invoice customer differ; the allocation relation has no owner-equality constraint.',
    required: ['Payment.id', 'Payment.userId', 'PaymentAllocation.id', 'PaymentAllocation.paymentId', 'PaymentAllocation.invoiceId', 'UserInvoice.id', 'UserInvoice.userId'],
    sql: `WITH bad AS (SELECT a.id, p.id AS payment_id, i.id AS invoice_id
                      FROM "PaymentAllocation" a JOIN "Payment" p ON p.id = a."paymentId"
                      JOIN "UserInvoice" i ON i.id = a."invoiceId" WHERE p."userId" <> i."userId"),
          ranked AS (SELECT bad.*, ROW_NUMBER() OVER (ORDER BY id) AS sample_rank FROM bad)
          SELECT COUNT(*)::bigint AS count,
                 COALESCE(jsonb_agg(jsonb_build_object('allocationId', id, 'paymentId', payment_id, 'invoiceId', invoice_id) ORDER BY id) FILTER (WHERE sample_rank <= ${sampleLimit}), '[]'::jsonb) AS samples
          FROM ranked`,
  },
  {
    ruleId: 'FIN-PAYMENT-ALLOCATION-CURRENCY-MISMATCH', gapIds: ['G06', 'G13', 'G23'], severity: 'high',
    classification: 'reconciliation_candidate', scope: 'payment allocation currency versus invoice currency', currency: 'payment and invoice currency codes',
    reason: 'The allocation has no FX snapshot or currency field; different currencies require approved conversion evidence before they can be compared.',
    required: ['PaymentAllocation.id', 'PaymentAllocation.paymentId', 'PaymentAllocation.invoiceId', 'Payment.id', 'Payment.currency', 'UserInvoice.id', 'UserInvoice.currency'],
    sql: `WITH bad AS (SELECT a.id, p.id AS payment_id, i.id AS invoice_id, p.currency AS payment_currency, i.currency AS invoice_currency
                      FROM "PaymentAllocation" a JOIN "Payment" p ON p.id=a."paymentId"
                      JOIN "UserInvoice" i ON i.id=a."invoiceId" WHERE p.currency <> i.currency),
          ranked AS (SELECT bad.*, ROW_NUMBER() OVER (ORDER BY id) AS sample_rank FROM bad)
          SELECT COUNT(*)::bigint AS count,
                 COALESCE(jsonb_agg(jsonb_build_object('allocationId', id, 'paymentId', payment_id, 'invoiceId', invoice_id, 'paymentCurrency', payment_currency, 'invoiceCurrency', invoice_currency) ORDER BY id) FILTER (WHERE sample_rank <= ${sampleLimit}), '[]'::jsonb) AS samples
          FROM ranked`,
  },
  {
    ruleId: 'FIN-CHARGE-ORPHANED-LEDGER-SOURCE', gapIds: ['G01', 'G17', 'G18'], severity: 'medium',
    classification: 'reconciliation_candidate', scope: 'ledger-backed shipment charge source IDs', currency: 'per charge currency',
    reason: 'A missing ledger row may reflect deletion, a migration variant, or deliberately detached history; the charge must not be recreated automatically.',
    required: ['ShipmentCharge.id', 'ShipmentCharge.sourceType', 'ShipmentCharge.sourceId', 'LedgerEntry.id'],
    sql: `WITH bad AS (SELECT c.id AS charge_id, c."sourceId" AS source_id FROM "ShipmentCharge" c
                      LEFT JOIN "LedgerEntry" e ON e.id=c."sourceId"
                      WHERE c."sourceType"='LEDGER_ENTRY' AND c."sourceId" IS NOT NULL AND e.id IS NULL),
          ranked AS (SELECT bad.*, ROW_NUMBER() OVER (ORDER BY charge_id) AS sample_rank FROM bad)
          SELECT COUNT(*)::bigint AS count,
                 COALESCE(jsonb_agg(jsonb_build_object('chargeId', charge_id, 'sourceId', source_id) ORDER BY charge_id) FILTER (WHERE sample_rank <= ${sampleLimit}), '[]'::jsonb) AS samples
          FROM ranked`,
  },
  {
    ruleId: 'FIN-LEGACY-PAID-AMOUNT-BACKFILL', gapIds: ['G18'], severity: 'high',
    classification: 'reconciliation_candidate', scope: 'legacy PAID invoices after migration backfill', currency: 'per invoice currency',
    reason: 'The historical migration added amountPaid with default zero and derived amountRemaining from status-independent values; no receipt is inferred or repaired.',
    required: ['UserInvoice.id', 'UserInvoice.status', 'UserInvoice.total', 'UserInvoice.amountPaid', 'UserInvoice.amountRemaining', 'UserInvoice.currency'],
    sql: `WITH bad AS (SELECT id, currency, status, total, "amountPaid", "amountRemaining" FROM "UserInvoice"
                      WHERE status::text = 'PAID' AND total > 0 AND ("amountPaid" = 0 OR "amountRemaining" >= total - 0.01)),
          ranked AS (SELECT bad.*, ROW_NUMBER() OVER (ORDER BY bad.id) AS sample_rank FROM bad)
          SELECT COUNT(*)::bigint AS count,
                 COALESCE(jsonb_agg(jsonb_build_object('invoiceId', id, 'currency', currency, 'status', status, 'total', total, 'amountPaid', "amountPaid", 'amountRemaining', "amountRemaining") ORDER BY id) FILTER (WHERE sample_rank <= ${sampleLimit}), '[]'::jsonb) AS samples
          FROM ranked`,
  },
  {
    ruleId: 'FIN-CUSTOMER-LEDGER-BALANCE', gapIds: ['G15', 'G23'], severity: 'medium',
    classification: 'reconciliation_candidate', scope: 'stored customer running balances', currency: 'ledger currency is not schema-enforced',
    reason: 'Balance snapshots are recomputed in deterministic transactionDate/createdAt/id order using the current customer helper exclusions.',
    required: ['LedgerEntry.id', 'LedgerEntry.userId', 'LedgerEntry.transactionDate', 'LedgerEntry.createdAt', 'LedgerEntry.type', 'LedgerEntry.amount', 'LedgerEntry.balance', 'LedgerEntry.metadata'],
    sql: `WITH running AS (
            SELECT id, "userId", balance,
                   SUM(CASE WHEN COALESCE(metadata->>'isPaymentAllocation', 'false') = 'true'
                                  OR (metadata->>'importSource' IN ('BANK_OF_AMERICA_CSV', 'PLAID_TRANSACTIONS', 'FINICITY_TRANSACTIONS')
                                      AND (metadata->>'plaidRemovedAt' IS NOT NULL OR metadata->>'bankSyncRemovedAt' IS NOT NULL))
                            THEN 0 WHEN type = 'DEBIT' THEN amount ELSE -amount END)
                     OVER (PARTITION BY "userId" ORDER BY "transactionDate", "createdAt", id ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS expected
            FROM "LedgerEntry")
          SELECT COUNT(*)::bigint AS count,
                 COALESCE(jsonb_agg(jsonb_build_object('ledgerEntryId', id, 'userId', "userId", 'storedBalance', balance, 'expectedBalance', expected) ORDER BY id) FILTER (WHERE sample_rank <= ${sampleLimit}), '[]'::jsonb) AS samples
          FROM (SELECT *, ROW_NUMBER() OVER (ORDER BY id) AS sample_rank FROM running WHERE ABS(balance - expected) > 0.01) differences`,
  },
  {
    ruleId: 'FIN-ORPHANED-OPTIONAL-FOREIGN-KEYS', gapIds: ['G18', 'G24'], severity: 'high',
    classification: 'confirmed_structural_inconsistency', scope: 'optional source/actor FKs represented by Prisma relations', currency: 'not applicable',
    reason: 'Non-null optional relation IDs without a referenced row cannot be followed; deleting/merging source records is not proposed.',
    required: ['OfficeExpense.id', 'OfficeExpense.recordedById', 'OfficeExpense.recurringExpenseId', 'RecurringExpense.id', 'RecurringExpense.createdById', 'ExpenseBudget.id', 'ExpenseBudget.createdById', 'LedgerTransfer.id', 'LedgerTransfer.sourceUserId', 'LedgerTransfer.sourceCompanyId', 'LedgerTransfer.destUserId', 'LedgerTransfer.destCompanyId', 'LedgerTransfer.createdById', 'User.id', 'Company.id'],
    sql: `WITH bad AS (
            SELECT 'OfficeExpense.recordedById' AS relation_name, e.id AS evidence_id FROM "OfficeExpense" e LEFT JOIN "User" u ON u.id=e."recordedById" WHERE e."recordedById" IS NOT NULL AND u.id IS NULL
            UNION ALL SELECT 'OfficeExpense.recurringExpenseId', e.id FROM "OfficeExpense" e LEFT JOIN "RecurringExpense" r ON r.id=e."recurringExpenseId" WHERE e."recurringExpenseId" IS NOT NULL AND r.id IS NULL
            UNION ALL SELECT 'RecurringExpense.createdById', r.id FROM "RecurringExpense" r LEFT JOIN "User" u ON u.id=r."createdById" WHERE r."createdById" IS NOT NULL AND u.id IS NULL
            UNION ALL SELECT 'ExpenseBudget.createdById', b.id FROM "ExpenseBudget" b LEFT JOIN "User" u ON u.id=b."createdById" WHERE b."createdById" IS NOT NULL AND u.id IS NULL
            UNION ALL SELECT 'LedgerTransfer.sourceUserId', t.id FROM "LedgerTransfer" t LEFT JOIN "User" u ON u.id=t."sourceUserId" WHERE t."sourceUserId" IS NOT NULL AND u.id IS NULL
            UNION ALL SELECT 'LedgerTransfer.sourceCompanyId', t.id FROM "LedgerTransfer" t LEFT JOIN "Company" c ON c.id=t."sourceCompanyId" WHERE t."sourceCompanyId" IS NOT NULL AND c.id IS NULL
            UNION ALL SELECT 'LedgerTransfer.destUserId', t.id FROM "LedgerTransfer" t LEFT JOIN "User" u ON u.id=t."destUserId" WHERE t."destUserId" IS NOT NULL AND u.id IS NULL
            UNION ALL SELECT 'LedgerTransfer.destCompanyId', t.id FROM "LedgerTransfer" t LEFT JOIN "Company" c ON c.id=t."destCompanyId" WHERE t."destCompanyId" IS NOT NULL AND c.id IS NULL
            UNION ALL SELECT 'LedgerTransfer.createdById', t.id FROM "LedgerTransfer" t LEFT JOIN "User" u ON u.id=t."createdById" WHERE t."createdById" IS NOT NULL AND u.id IS NULL),
          ranked AS (SELECT bad.*, ROW_NUMBER() OVER (ORDER BY relation_name, evidence_id) AS sample_rank FROM bad)
          SELECT COUNT(*)::bigint AS count,
                 COALESCE(jsonb_agg(jsonb_build_object('relation', relation_name, 'evidenceId', evidence_id) ORDER BY relation_name, evidence_id) FILTER (WHERE sample_rank <= ${sampleLimit}), '[]'::jsonb) AS samples
          FROM ranked`,
  },
  {
    ruleId: 'FIN-ORPHANED-REQUIRED-FOREIGN-KEYS', gapIds: ['G18'], severity: 'high',
    classification: 'confirmed_structural_inconsistency', scope: 'required shipment, charge, invoice, payment, allocation, ledger and expense parent references', currency: 'not applicable',
    reason: 'Required references without a current parent violate expected relational identity; inspect historical migration/cascade and catalog state before interpreting.',
    required: ['Shipment.id', 'Shipment.userId', 'ShipmentCharge.id', 'ShipmentCharge.shipmentId', 'ShipmentCharge.userId', 'UserInvoice.id', 'UserInvoice.userId', 'Payment.id', 'Payment.userId', 'Payment.shipmentId', 'PaymentAllocation.id', 'PaymentAllocation.paymentId', 'PaymentAllocation.invoiceId', 'LedgerEntry.id', 'LedgerEntry.userId', 'CompanyLedgerEntry.id', 'CompanyLedgerEntry.companyId', 'DispatchExpense.id', 'DispatchExpense.dispatchId', 'ContainerExpense.id', 'ContainerExpense.containerId', 'TransitExpense.id', 'TransitExpense.transitId', 'ContainerInvoice.id', 'ContainerInvoice.containerId', 'User.id', 'Company.id', 'Dispatch.id', 'Container.id', 'Transit.id', 'Shipment.id'],
    sql: `WITH bad AS (
            SELECT 'Shipment.userId' AS relation_name, s.id AS evidence_id FROM "Shipment" s LEFT JOIN "User" u ON u.id=s."userId" WHERE u.id IS NULL
            UNION ALL SELECT 'ShipmentCharge.shipmentId', c.id FROM "ShipmentCharge" c LEFT JOIN "Shipment" s ON s.id=c."shipmentId" WHERE s.id IS NULL
            UNION ALL SELECT 'ShipmentCharge.userId', c.id FROM "ShipmentCharge" c LEFT JOIN "User" u ON u.id=c."userId" WHERE u.id IS NULL
            UNION ALL SELECT 'UserInvoice.userId', i.id FROM "UserInvoice" i LEFT JOIN "User" u ON u.id=i."userId" WHERE u.id IS NULL
            UNION ALL SELECT 'Payment.userId', p.id FROM "Payment" p LEFT JOIN "User" u ON u.id=p."userId" WHERE u.id IS NULL
            UNION ALL SELECT 'Payment.shipmentId', p.id FROM "Payment" p LEFT JOIN "Shipment" s ON s.id=p."shipmentId" WHERE s.id IS NULL
            UNION ALL SELECT 'PaymentAllocation.paymentId', a.id FROM "PaymentAllocation" a LEFT JOIN "Payment" p ON p.id=a."paymentId" WHERE p.id IS NULL
            UNION ALL SELECT 'PaymentAllocation.invoiceId', a.id FROM "PaymentAllocation" a LEFT JOIN "UserInvoice" i ON i.id=a."invoiceId" WHERE i.id IS NULL
            UNION ALL SELECT 'LedgerEntry.userId', e.id FROM "LedgerEntry" e LEFT JOIN "User" u ON u.id=e."userId" WHERE u.id IS NULL
            UNION ALL SELECT 'CompanyLedgerEntry.companyId', e.id FROM "CompanyLedgerEntry" e LEFT JOIN "Company" c ON c.id=e."companyId" WHERE c.id IS NULL
            UNION ALL SELECT 'DispatchExpense.dispatchId', e.id FROM "DispatchExpense" e LEFT JOIN "Dispatch" p ON p.id=e."dispatchId" WHERE p.id IS NULL
            UNION ALL SELECT 'ContainerExpense.containerId', e.id FROM "ContainerExpense" e LEFT JOIN "Container" c ON c.id=e."containerId" WHERE c.id IS NULL
            UNION ALL SELECT 'TransitExpense.transitId', e.id FROM "TransitExpense" e LEFT JOIN "Transit" t ON t.id=e."transitId" WHERE t.id IS NULL
            UNION ALL SELECT 'ContainerInvoice.containerId', i.id FROM "ContainerInvoice" i LEFT JOIN "Container" c ON c.id=i."containerId" WHERE c.id IS NULL),
          ranked AS (SELECT bad.*, ROW_NUMBER() OVER (ORDER BY relation_name, evidence_id) AS sample_rank FROM bad)
          SELECT COUNT(*)::bigint AS count,
                 COALESCE(jsonb_agg(jsonb_build_object('relation', relation_name, 'evidenceId', evidence_id) ORDER BY relation_name, evidence_id) FILTER (WHERE sample_rank <= ${sampleLimit}), '[]'::jsonb) AS samples
          FROM ranked`,
  },
  {
    ruleId: 'FIN-COMPANY-LEDGER-BALANCE', gapIds: ['G12', 'G15', 'G23'], severity: 'medium',
    classification: 'reconciliation_candidate', scope: 'stored supplier/company running balances', currency: 'ledger currency is not schema-enforced',
    reason: 'Company ledger signs are not customer signs: debit reduces the payable balance and credit increases it.',
    required: ['CompanyLedgerEntry.id', 'CompanyLedgerEntry.companyId', 'CompanyLedgerEntry.transactionDate', 'CompanyLedgerEntry.createdAt', 'CompanyLedgerEntry.type', 'CompanyLedgerEntry.amount', 'CompanyLedgerEntry.balance'],
    sql: `WITH running AS (
            SELECT id, "companyId", balance,
                   SUM(CASE WHEN type = 'DEBIT' THEN amount ELSE -amount END)
                     OVER (PARTITION BY "companyId" ORDER BY "transactionDate", "createdAt", id ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS expected
            FROM "CompanyLedgerEntry")
          SELECT COUNT(*)::bigint AS count,
                 COALESCE(jsonb_agg(jsonb_build_object('companyLedgerEntryId', id, 'companyId', "companyId", 'storedBalance', balance, 'expectedBalance', expected) ORDER BY id) FILTER (WHERE sample_rank <= ${sampleLimit}), '[]'::jsonb) AS samples
          FROM (SELECT *, ROW_NUMBER() OVER (ORDER BY id) AS sample_rank FROM running WHERE ABS(balance - expected) > 0.01) differences`,
  },
  {
    ruleId: 'FIN-TRANSFER-STALE-ENTRY-REFERENCE', gapIds: ['G17'], severity: 'medium',
    classification: 'reconciliation_candidate', scope: 'transfer-linked ledger entries', currency: 'per transfer currency',
    reason: 'Transfer entry references are plain IDs without foreign keys; a non-null unresolved reference is stale.',
    required: ['LedgerTransfer.id', 'LedgerTransfer.transferNumber', 'LedgerTransfer.sourceLedgerEntryId', 'LedgerTransfer.sourceCompanyLedgerEntryId', 'LedgerTransfer.destLedgerEntryId', 'LedgerTransfer.destCompanyLedgerEntryId', 'LedgerEntry.id', 'CompanyLedgerEntry.id'],
    sql: `WITH bad AS (
            SELECT t.id, t."transferNumber", t."sourceLedgerEntryId", t."sourceCompanyLedgerEntryId", t."destLedgerEntryId", t."destCompanyLedgerEntryId"
            FROM "LedgerTransfer" t
            LEFT JOIN "LedgerEntry" sul ON sul.id = t."sourceLedgerEntryId"
            LEFT JOIN "CompanyLedgerEntry" scl ON scl.id = t."sourceCompanyLedgerEntryId"
            LEFT JOIN "LedgerEntry" dul ON dul.id = t."destLedgerEntryId"
            LEFT JOIN "CompanyLedgerEntry" dcl ON dcl.id = t."destCompanyLedgerEntryId"
            WHERE (t."sourceLedgerEntryId" IS NOT NULL AND sul.id IS NULL)
               OR (t."sourceCompanyLedgerEntryId" IS NOT NULL AND scl.id IS NULL)
               OR (t."destLedgerEntryId" IS NOT NULL AND dul.id IS NULL)
               OR (t."destCompanyLedgerEntryId" IS NOT NULL AND dcl.id IS NULL)),
          ranked AS (SELECT bad.*, ROW_NUMBER() OVER (ORDER BY bad.id) AS sample_rank FROM bad)
          SELECT COUNT(*)::bigint AS count,
                 COALESCE(jsonb_agg(jsonb_build_object('transferId', id, 'transferNumber', "transferNumber", 'sourceLedgerEntryId', "sourceLedgerEntryId", 'sourceCompanyLedgerEntryId', "sourceCompanyLedgerEntryId", 'destLedgerEntryId', "destLedgerEntryId", 'destCompanyLedgerEntryId', "destCompanyLedgerEntryId") ORDER BY id) FILTER (WHERE sample_rank <= ${sampleLimit}), '[]'::jsonb) AS samples
          FROM ranked`,
  },
  {
    ruleId: 'FIN-OWNER-CURRENCY-MISMATCH', gapIds: ['G05', 'G13', 'G17'], severity: 'medium',
    classification: 'reconciliation_candidate', scope: 'charge-to-shipment ownership and invoice FX evidence', currency: 'USD base; application formats USD/EUR/GBP/CAD/AUD/JPY/CNY/AED/AFN',
    reason: 'Charge owners are compared with current shipment owners; reassignment history and non-USD invoice-rate evidence require review.',
    required: ['Shipment.id', 'Shipment.userId', 'ShipmentCharge.id', 'ShipmentCharge.shipmentId', 'ShipmentCharge.userId', 'UserInvoice.id', 'UserInvoice.currency', 'UserInvoice.fxRate', 'ShipmentCharge.currency'],
    sql: `WITH bad AS (
            SELECT 'charge_owner' AS issue, c.id AS evidence_id, c."shipmentId" AS owner_id, c.currency AS currency
            FROM "ShipmentCharge" c JOIN "Shipment" s ON s.id = c."shipmentId" WHERE c."userId" <> s."userId"
            UNION ALL
            SELECT 'invoice_fx' AS issue, i.id AS evidence_id, i."userId" AS owner_id, i.currency AS currency
            FROM "UserInvoice" i WHERE i.currency <> 'USD' AND (i."fxRate" IS NULL OR i."fxRate" <= 0)
            UNION ALL
            SELECT 'unsupported_charge_currency' AS issue, c.id AS evidence_id, c."shipmentId" AS owner_id, c.currency AS currency
            FROM "ShipmentCharge" c WHERE c.currency NOT IN ('USD', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY', 'CNY', 'AED', 'AFN')),
          ranked AS (SELECT bad.*, ROW_NUMBER() OVER (ORDER BY bad.issue, bad.evidence_id) AS sample_rank FROM bad)
          SELECT COUNT(*)::bigint AS count,
                 COALESCE(jsonb_agg(jsonb_build_object('issue', issue, 'evidenceId', evidence_id, 'ownerOrShipmentId', owner_id, 'currency', currency) ORDER BY issue, evidence_id) FILTER (WHERE sample_rank <= ${sampleLimit}), '[]'::jsonb) AS samples
          FROM ranked`,
  },
  {
    ruleId: 'FIN-COMPANY-SETTLED-FLAG-WITHOUT-PAYOUT', gapIds: ['G12'], severity: 'high',
    classification: 'reconciliation_candidate', scope: 'settled company ledger entries versus payout references', currency: 'company ledger currency is not schema-enforced',
    reason: 'A settled flag is not payment evidence; legacy payout metadata and exact allocations require review.',
    required: ['CompanyLedgerEntry.id', 'CompanyLedgerEntry.companyId', 'CompanyLedgerEntry.metadata', 'CompanyLedgerEntry.category', 'CompanyLedgerEntry.reference'],
    sql: `WITH bad AS (
            SELECT obligation.id, obligation."companyId", obligation.reference
            FROM "CompanyLedgerEntry" obligation
            WHERE obligation.metadata->>'settled' = 'true'
              AND NOT EXISTS (
                SELECT 1 FROM "CompanyLedgerEntry" payout
                WHERE payout."companyId" = obligation."companyId"
                  AND (payout.metadata->'settledEntryIds') ? obligation.id
                  AND (payout.metadata->>'isSettlement' = 'true' OR payout.category = 'Carrier Settlement'))),
          ranked AS (SELECT bad.*, ROW_NUMBER() OVER (ORDER BY bad.id) AS sample_rank FROM bad)
          SELECT COUNT(*)::bigint AS count,
                 COALESCE(jsonb_agg(jsonb_build_object('companyLedgerEntryId', id, 'companyId', "companyId", 'reference', reference) ORDER BY id) FILTER (WHERE sample_rank <= ${sampleLimit}), '[]'::jsonb) AS samples
          FROM ranked`,
  },
  {
    ruleId: 'FIN-STALE-EXPENSE-COMPANY-LINK', gapIds: ['G17', 'G18'], severity: 'medium',
    classification: 'reconciliation_candidate', scope: 'customer/company expense reference links', currency: 'ledger currency is not schema-enforced',
    reason: 'The company side uses a plain-text shipment-expense reference; unresolved source IDs indicate stale or deleted counterpart records.',
    required: ['CompanyLedgerEntry.id', 'CompanyLedgerEntry.reference', 'LedgerEntry.id'],
    sql: `WITH bad AS (SELECT c.id
                      FROM "CompanyLedgerEntry" c
                      LEFT JOIN "LedgerEntry" u ON u.id = substring(c.reference FROM length('shipment-expense:') + 1)
                      WHERE c.reference LIKE 'shipment-expense:%' AND u.id IS NULL),
          ranked AS (SELECT bad.*, ROW_NUMBER() OVER (ORDER BY bad.id) AS sample_rank FROM bad)
          SELECT COUNT(*)::bigint AS count,
                 COALESCE(jsonb_agg(jsonb_build_object('companyLedgerEntryId', id) ORDER BY id) FILTER (WHERE sample_rank <= ${sampleLimit}), '[]'::jsonb) AS samples
          FROM ranked`,
  },
  {
    ruleId: 'FIN-NONFINITE-MONEY-AMOUNTS', gapIds: ['G15', 'G23'], severity: 'medium',
    classification: 'reconciliation_candidate', scope: 'persisted monetary float fields', currency: 'per source currency',
    reason: 'Finite/non-negative values and currency minor-unit precision have no database check; sub-cent values are policy-dependent.',
    required: ['ShipmentCharge.id', 'ShipmentCharge.totalAmount', 'Payment.id', 'Payment.amount', 'LedgerEntry.id', 'LedgerEntry.amount', 'CompanyLedgerEntry.id', 'CompanyLedgerEntry.amount', 'OfficeExpense.id', 'OfficeExpense.amount'],
    sql: `WITH bad AS (
            SELECT 'charge' AS model, id AS evidence_id, 'non_finite' AS issue FROM "ShipmentCharge" WHERE "totalAmount"::text IN ('NaN', 'Infinity', '-Infinity')
            UNION ALL SELECT 'payment', id, 'non_finite' FROM "Payment" WHERE amount::text IN ('NaN', 'Infinity', '-Infinity')
            UNION ALL SELECT 'customer_ledger', id, 'non_finite' FROM "LedgerEntry" WHERE amount::text IN ('NaN', 'Infinity', '-Infinity')
            UNION ALL SELECT 'company_ledger', id, 'non_finite' FROM "CompanyLedgerEntry" WHERE amount::text IN ('NaN', 'Infinity', '-Infinity')
            UNION ALL SELECT 'office_expense', id, 'non_finite' FROM "OfficeExpense" WHERE amount::text IN ('NaN', 'Infinity', '-Infinity')),
          ranked AS (SELECT bad.*, ROW_NUMBER() OVER (ORDER BY model, evidence_id) AS sample_rank FROM bad)
          SELECT COUNT(*)::bigint AS count,
                 COALESCE(jsonb_agg(jsonb_build_object('model', model, 'evidenceId', evidence_id, 'issue', issue) ORDER BY model, evidence_id) FILTER (WHERE sample_rank <= ${sampleLimit}), '[]'::jsonb) AS samples
          FROM ranked`,
  },
  {
    ruleId: 'FIN-CONTAINER-VENDOR-INVOICE-BOUNDARY', gapIds: ['G24'], severity: 'info',
    classification: 'informational_boundary', scope: 'supplier documents versus company payables', currency: 'per document currency',
    reason: 'ContainerInvoice records supplier documents but have no payable relation; a missing posting is not automatically an error under the current boundary.',
    required: ['ContainerInvoice.id', 'ContainerInvoice.containerId', 'ContainerInvoice.invoiceNumber', 'ContainerInvoice.amount', 'ContainerInvoice.currency'],
    sql: `WITH ranked AS (SELECT id, "containerId", "invoiceNumber", amount, currency,
                               ROW_NUMBER() OVER (ORDER BY id) AS sample_rank FROM "ContainerInvoice")
          SELECT COUNT(*)::bigint AS count,
                 COALESCE(jsonb_agg(jsonb_build_object('containerInvoiceId', id, 'containerId', "containerId", 'invoiceNumber', "invoiceNumber", 'amount', amount, 'currency', currency) ORDER BY id) FILTER (WHERE sample_rank <= ${sampleLimit}), '[]'::jsonb) AS samples
          FROM ranked`,
  },
  {
    ruleId: 'FIN-FRACTIONAL-CENT-AMOUNTS', gapIds: ['G15', 'G23'], severity: 'low',
    classification: 'reconciliation_candidate', scope: 'float-backed invoice, receipt and expense amounts', currency: 'minor-unit policy not approved',
    reason: 'Sub-cent values require currency-specific rounding policy; findings are not auto-repair targets.',
    required: ['InvoiceLineItem.id', 'InvoiceLineItem.amount', 'Payment.id', 'Payment.amount', 'LedgerEntry.id', 'LedgerEntry.amount', 'CompanyLedgerEntry.id', 'CompanyLedgerEntry.amount', 'OfficeExpense.id', 'OfficeExpense.amount'],
    sql: `WITH bad AS (
            SELECT 'invoice_line' AS model, id AS evidence_id FROM "InvoiceLineItem" WHERE ABS(amount * 100 - ROUND(amount * 100)) > 0.000001
            UNION ALL SELECT 'payment', id FROM "Payment" WHERE ABS(amount * 100 - ROUND(amount * 100)) > 0.000001
            UNION ALL SELECT 'customer_ledger', id FROM "LedgerEntry" WHERE ABS(amount * 100 - ROUND(amount * 100)) > 0.000001
            UNION ALL SELECT 'company_ledger', id FROM "CompanyLedgerEntry" WHERE ABS(amount * 100 - ROUND(amount * 100)) > 0.000001
            UNION ALL SELECT 'office_expense', id FROM "OfficeExpense" WHERE ABS(amount * 100 - ROUND(amount * 100)) > 0.000001),
          ranked AS (SELECT bad.*, ROW_NUMBER() OVER (ORDER BY model, evidence_id) AS sample_rank FROM bad)
          SELECT COUNT(*)::bigint AS count,
                 COALESCE(jsonb_agg(jsonb_build_object('model', model, 'evidenceId', evidence_id) ORDER BY model, evidence_id) FILTER (WHERE sample_rank <= ${sampleLimit}), '[]'::jsonb) AS samples
          FROM ranked`,
  },
  {
    ruleId: 'FIN-MIXED-CURRENCY-CUSTOMER-LEDGER', gapIds: ['G15', 'G23', 'G24'], severity: 'high',
    classification: 'reconciliation_candidate', scope: 'currency-tagged customer ledger entries by account', currency: 'optional metadata currency',
    reason: 'Customer balance helpers aggregate amounts without currency separation; mixed explicit currency tags cannot safely be combined.',
    required: ['LedgerEntry.id', 'LedgerEntry.userId', 'LedgerEntry.metadata'],
    sql: `WITH bad AS (SELECT "userId", COUNT(DISTINCT metadata->>'currency') AS currencies
                      FROM "LedgerEntry" WHERE metadata->>'currency' IS NOT NULL
                      GROUP BY "userId" HAVING COUNT(DISTINCT metadata->>'currency') > 1),
          ranked AS (SELECT bad.*, ROW_NUMBER() OVER (ORDER BY "userId") AS sample_rank FROM bad)
          SELECT COUNT(*)::bigint AS count,
                 COALESCE(jsonb_agg(jsonb_build_object('userId', "userId", 'currencyCount', currencies) ORDER BY "userId") FILTER (WHERE sample_rank <= ${sampleLimit}), '[]'::jsonb) AS samples
          FROM ranked`,
  },
  {
    ruleId: 'FIN-BANK-REMOVED-IMPORT-LINK', gapIds: ['G14', 'G16'], severity: 'medium',
    classification: 'reconciliation_candidate', scope: 'removed Plaid observations with ledger links', currency: 'not stored on Plaid observation',
    reason: 'A provider removal is a source correction, not proof of a cash reversal; verify the business event independently.',
    required: ['PlaidSyncedTransaction.id', 'PlaidSyncedTransaction.isRemoved', 'PlaidSyncedTransaction.ledgerEntryId', 'LedgerEntry.id'],
    sql: `WITH bad AS (SELECT p.id, p."ledgerEntryId" FROM "PlaidSyncedTransaction" p
                      JOIN "LedgerEntry" l ON l.id = p."ledgerEntryId" WHERE p."isRemoved" = true),
          ranked AS (SELECT bad.*, ROW_NUMBER() OVER (ORDER BY bad.id) AS sample_rank FROM bad)
          SELECT COUNT(*)::bigint AS count,
                 COALESCE(jsonb_agg(jsonb_build_object('plaidTransactionId', id, 'ledgerEntryId', "ledgerEntryId") ORDER BY id) FILTER (WHERE sample_rank <= ${sampleLimit}), '[]'::jsonb) AS samples
          FROM ranked`,
  },
  {
    ruleId: 'FIN-BANK-OBSERVATION-MULTIPLE-LEDGER-LINKS', gapIds: ['G14', 'G16'], severity: 'medium',
    classification: 'reconciliation_candidate', scope: 'multiple provider/bank observations attached to the same customer ledger entry', currency: 'provider observation currency may be absent',
    reason: 'Repeated linked bank observations may be duplicate provider representations or a valid grouped/split match; they are not additional cash by themselves.',
    required: ['PlaidSyncedTransaction.id', 'PlaidSyncedTransaction.ledgerEntryId', 'BankReconciliation.id', 'BankReconciliation.ledgerEntryId', 'BankReconciliation.bankSource', 'BankReconciliation.sourceKey'],
    sql: `WITH observations AS (
            SELECT p."ledgerEntryId" AS ledger_entry_id, 'PLAID' AS source FROM "PlaidSyncedTransaction" p WHERE p."ledgerEntryId" IS NOT NULL
            UNION ALL SELECT "ledgerEntryId", 'BANK_RECONCILIATION:' || "bankSource" FROM "BankReconciliation" WHERE "ledgerEntryId" IS NOT NULL AND status='MATCHED'),
          bad AS (SELECT ledger_entry_id, COUNT(*) AS observation_count, COUNT(DISTINCT source) AS source_count
                  FROM observations GROUP BY ledger_entry_id HAVING COUNT(*) > 1),
          ranked AS (SELECT bad.*, ROW_NUMBER() OVER (ORDER BY ledger_entry_id) AS sample_rank FROM bad)
          SELECT COUNT(*)::bigint AS count,
                 COALESCE(jsonb_agg(jsonb_build_object('ledgerEntryId', ledger_entry_id, 'observationCount', observation_count, 'sourceCount', source_count) ORDER BY ledger_entry_id) FILTER (WHERE sample_rank <= ${sampleLimit}), '[]'::jsonb) AS samples
          FROM ranked`,
  },
  {
    ruleId: 'FIN-PORTAL-ACCOUNT-BOUNDARY', gapIds: ['G24'], severity: 'info',
    classification: 'informational_boundary', scope: 'partner-portal-only collections', currency: 'not stored on portal ledger entries',
    reason: 'Portal payment records and portal ledgers are separate from main customer payments and customer AR by design in current handlers.',
    required: ['PartnerPortalPaymentRecord.id', 'PartnerPortalPaymentRecord.partnerCustomerId', 'PartnerPortalPaymentRecord.amount', 'PartnerPortalLedgerEntry.id', 'PartnerPortalLedgerEntry.paymentRecordId'],
    sql: `WITH ranked AS (SELECT id, "partnerCustomerId", amount, "paymentDate",
                               ROW_NUMBER() OVER (ORDER BY id) AS sample_rank FROM "PartnerPortalPaymentRecord")
          SELECT COUNT(*)::bigint AS count,
                 COALESCE(jsonb_agg(jsonb_build_object('portalPaymentRecordId', id, 'partnerCustomerId', "partnerCustomerId", 'amount', amount, 'paymentDate', "paymentDate") ORDER BY id) FILTER (WHERE sample_rank <= ${sampleLimit}), '[]'::jsonb) AS samples
          FROM ranked`,
  },
  {
    ruleId: 'FIN-OPEX-STATUS-SCOPE', gapIds: ['G24'], severity: 'info',
    classification: 'informational_boundary', scope: 'office expenses by payment status', currency: 'per expense currency',
    reason: 'Office expenses are reported separately; payment status is not cash evidence and no consolidated profit boundary is approved.',
    required: ['OfficeExpense.id', 'OfficeExpense.amount', 'OfficeExpense.currency', 'OfficeExpense.expenseDate', 'OfficeExpense.status'],
    sql: `WITH grouped AS (SELECT status, currency, COUNT(*)::bigint AS n,
                                ROW_NUMBER() OVER (ORDER BY status, currency) AS sample_rank
                         FROM "OfficeExpense" GROUP BY status, currency)
          SELECT COALESCE(SUM(n), 0)::bigint AS count,
                 COALESCE(jsonb_agg(jsonb_build_object('status', status, 'currency', currency, 'count', n) ORDER BY status, currency) FILTER (WHERE sample_rank <= ${sampleLimit}), '[]'::jsonb) AS samples
          FROM grouped`,
  },
  {
    ruleId: 'FIN-CASH-MODE-NOT-RECEIPT', gapIds: ['G02', 'G24'], severity: 'medium',
    classification: 'reconciliation_candidate', scope: 'cash-mode completed shipments without a completed payment record', currency: 'payment currency',
    reason: 'CASH is a shipment label, not evidence of cash receipt; legacy ledger credits and deposits require review.',
    required: ['Shipment.id', 'Shipment.paymentMode', 'Shipment.paymentStatus', 'Payment.id', 'Payment.shipmentId', 'Payment.status'],
    sql: `WITH bad AS (SELECT s.id, s."userId", s."paymentStatus"
                      FROM "Shipment" s WHERE s."paymentMode" = 'CASH' AND s."paymentStatus" = 'COMPLETED'
                        AND NOT EXISTS (SELECT 1 FROM "Payment" p WHERE p."shipmentId" = s.id AND p.status = 'COMPLETED')),
          ranked AS (SELECT bad.*, ROW_NUMBER() OVER (ORDER BY bad.id) AS sample_rank FROM bad)
          SELECT COUNT(*)::bigint AS count,
                 COALESCE(jsonb_agg(jsonb_build_object('shipmentId', id, 'userId', "userId", 'paymentStatus', "paymentStatus") ORDER BY id) FILTER (WHERE sample_rank <= ${sampleLimit}), '[]'::jsonb) AS samples
          FROM ranked`,
  },
];

const expectedSchema = [
  { name: 'enum:PaymentStatus', sql: `SELECT EXISTS (SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid=t.typnamespace WHERE n.nspname=current_schema() AND t.typname='PaymentStatus') AS present` },
  { name: 'enum:UserInvoiceStatus', sql: `SELECT EXISTS (SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid=t.typnamespace WHERE n.nspname=current_schema() AND t.typname='UserInvoiceStatus') AS present` },
  { name: 'enum-value:PaymentStatus.PROCESSING', sql: `SELECT EXISTS (SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid=t.typnamespace JOIN pg_enum e ON e.enumtypid=t.oid WHERE n.nspname=current_schema() AND t.typname='PaymentStatus' AND e.enumlabel='PROCESSING') AS present` },
  { name: 'enum-value:PaymentStatus.PARTIALLY_REFUNDED', sql: `SELECT EXISTS (SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid=t.typnamespace JOIN pg_enum e ON e.enumtypid=t.oid WHERE n.nspname=current_schema() AND t.typname='PaymentStatus' AND e.enumlabel='PARTIALLY_REFUNDED') AS present` },
  { name: 'enum-value:UserInvoiceStatus.PARTIALLY_PAID', sql: `SELECT EXISTS (SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid=t.typnamespace JOIN pg_enum e ON e.enumtypid=t.oid WHERE n.nspname=current_schema() AND t.typname='UserInvoiceStatus' AND e.enumlabel='PARTIALLY_PAID') AS present` },
  { name: 'enum-value:UserInvoiceStatus.VOID', sql: `SELECT EXISTS (SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid=t.typnamespace JOIN pg_enum e ON e.enumtypid=t.oid WHERE n.nspname=current_schema() AND t.typname='UserInvoiceStatus' AND e.enumlabel='VOID') AS present` },
  { name: 'enum-value:UserInvoiceStatus.REFUNDED', sql: `SELECT EXISTS (SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid=t.typnamespace JOIN pg_enum e ON e.enumtypid=t.oid WHERE n.nspname=current_schema() AND t.typname='UserInvoiceStatus' AND e.enumlabel='REFUNDED') AS present` },
  { name: 'table:PaymentAllocation', sql: `SELECT to_regclass(format('%I.%I', current_schema(), 'PaymentAllocation')) IS NOT NULL AS present` },
  { name: 'table:BankReconciliation', sql: `SELECT to_regclass(format('%I.%I', current_schema(), 'BankReconciliation')) IS NOT NULL AS present` },
  { name: 'table:OfficeExpense', sql: `SELECT to_regclass(format('%I.%I', current_schema(), 'OfficeExpense')) IS NOT NULL AS present` },
  { name: 'table:RecurringExpense', sql: `SELECT to_regclass(format('%I.%I', current_schema(), 'RecurringExpense')) IS NOT NULL AS present` },
  { name: 'table:ExpenseBudget', sql: `SELECT to_regclass(format('%I.%I', current_schema(), 'ExpenseBudget')) IS NOT NULL AS present` },
  { name: 'table:LedgerTransfer', sql: `SELECT to_regclass(format('%I.%I', current_schema(), 'LedgerTransfer')) IS NOT NULL AS present` },
  { name: 'table:_prisma_migrations', sql: `SELECT to_regclass(format('%I.%I', current_schema(), '_prisma_migrations')) IS NOT NULL AS present` },
  { name: 'index:Payment_idempotencyKey_key', sql: `SELECT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname=current_schema() AND indexname='Payment_idempotencyKey_key' AND indexdef ILIKE '%WHERE ("idempotencyKey" IS NOT NULL)%') AS present` },
  { name: 'index:LedgerTransfer_transferNumber_key', sql: `SELECT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname=current_schema() AND indexname='LedgerTransfer_transferNumber_key' AND indexdef ILIKE '%UNIQUE%("transferNumber")%') AS present` },
  { name: 'index:OfficeExpense_recurringExpenseId_idx', sql: `SELECT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname=current_schema() AND indexname='OfficeExpense_recurringExpenseId_idx') AS present` },
  { name: 'index:RecurringExpense_nextDueDate_idx', sql: `SELECT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname=current_schema() AND indexname='RecurringExpense_nextDueDate_idx') AS present` },
  { name: 'index:ExpenseBudget_year_month_idx', sql: `SELECT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname=current_schema() AND indexname='ExpenseBudget_year_month_idx') AS present` },
  { name: 'fk:OfficeExpense_recurringExpenseId_fkey', sql: `SELECT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='OfficeExpense_recurringExpenseId_fkey' AND contype='f' AND confdeltype='n' AND confupdtype='c') AS present` },
  { name: 'fk:OfficeExpense_recordedById_fkey', sql: `SELECT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='OfficeExpense_recordedById_fkey' AND contype='f' AND confdeltype='n' AND confupdtype='c') AS present` },
  { name: 'fk:RecurringExpense_createdById_fkey', sql: `SELECT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='RecurringExpense_createdById_fkey' AND contype='f' AND confdeltype='n' AND confupdtype='c') AS present` },
  { name: 'fk:ExpenseBudget_createdById_fkey', sql: `SELECT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='ExpenseBudget_createdById_fkey' AND contype='f' AND confdeltype='n' AND confupdtype='c') AS present` },
  { name: 'fk:LedgerTransfer_sourceUserId_fkey', sql: `SELECT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='LedgerTransfer_sourceUserId_fkey' AND contype='f' AND confdeltype='n' AND confupdtype='c') AS present` },
  { name: 'fk:LedgerTransfer_sourceCompanyId_fkey', sql: `SELECT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='LedgerTransfer_sourceCompanyId_fkey' AND contype='f' AND confdeltype='n' AND confupdtype='c') AS present` },
  { name: 'fk:LedgerTransfer_destUserId_fkey', sql: `SELECT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='LedgerTransfer_destUserId_fkey' AND contype='f' AND confdeltype='n' AND confupdtype='c') AS present` },
  { name: 'fk:LedgerTransfer_destCompanyId_fkey', sql: `SELECT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='LedgerTransfer_destCompanyId_fkey' AND contype='f' AND confdeltype='n' AND confupdtype='c') AS present` },
  { name: 'fk:LedgerTransfer_createdById_fkey', sql: `SELECT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='LedgerTransfer_createdById_fkey' AND contype='f' AND confdeltype='n' AND confupdtype='c') AS present` },
];

const requiredColumns = new Set(checks.flatMap((check) => check.required));

type SchemaResult = {
  schemaChecks: Array<{ object: string; status: string }>;
  schemaStatus: string;
  migrationHistory: { expectedLatest: string; actualLatest: string | null; status: string };
};

function parseArgs() {
  const args = process.argv.slice(2);
  const modeValue = args.find((arg) => arg.startsWith('--mode='))?.slice('--mode='.length) ?? 'fixture';
  if (modeValue !== 'fixture' && modeValue !== 'database') {
    throw new Error('Use --mode=fixture or --mode=database.');
  }
  if (args.includes('--mode=database') && !args.includes('--allow-read-only-database')) {
    throw new Error('Database mode requires the explicit --allow-read-only-database flag.');
  }
  if (args.some((arg) => !arg.startsWith('--mode=') && arg !== '--allow-read-only-database')) {
    throw new Error('Unknown argument.');
  }
  return modeValue;
}

function record(status: Status, check: Check, count: number, evidenceIds: unknown[], reason?: string) {
  const sanitizedEvidenceIds = evidenceIds.slice(0, sampleLimit).map((sample) => {
    const fields = sample && typeof sample === 'object' ? Object.entries(sample as Record<string, unknown>) : [];
    const ids = fields.length
      ? fields
        .filter(([key, value]) => /(?:^id$|Id$)/.test(key) && typeof value === 'string')
        .map(([key, value]) => `${key}:${value}`)
      : [String(sample)];
    const fingerprintInput = ids.length ? ids.join('|') : fields.map(([key, value]) => `${key}:${String(value)}`).join('|');
    return `sha256:${createHash('sha256').update(`${sourceRevision}:${fingerprintInput}`).digest('hex').slice(0, 16)}`;
  });
  return {
    ruleId: check.ruleId,
    gapIds: check.gapIds,
    status,
    severity: check.severity,
    classification: check.classification,
    scope: check.scope,
    currency: check.currency,
    count,
    evidenceIds: sanitizedEvidenceIds,
    sampleLimit,
    ...(reason ? { reason } : {}),
  };
}

type BaselineFinding = ReturnType<typeof record>;

function safeError(error: unknown) {
  if (error instanceof Error && [
    'Use --mode=fixture or --mode=database.',
    'Database mode requires the explicit --allow-read-only-database flag.',
    'Unknown argument.',
    'Set FINANCE_BASELINE_DATABASE_URL to the specifically authorized database target. Connection strings are never printed.',
  ].includes(error.message)) return error.message;
  if (error && typeof error === 'object' && 'code' in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === 'string' && /^P\d{4}$/.test(code)) return `Database check failed with ${code}.`;
  }
  return 'Finance baseline failed; inspect local execution diagnostics.';
}

function fixtureResult(check: Check) {
  const charges = [
    { id: 'fixture-ledger-charge', shipmentId: 'fixture-shipment', sourceType: 'LEDGER_ENTRY', sourceId: 'fixture-expense', amount: 100, currency: 'USD', status: 'APPROVED', userId: 'fixture-user' },
    { id: 'fixture-ledger-charge-repeat', shipmentId: 'fixture-shipment', sourceType: 'LEDGER_ENTRY', sourceId: 'fixture-expense', amount: 100, currency: 'USD', status: 'APPROVED', userId: 'fixture-user' },
    { id: 'fixture-allocation-charge', shipmentId: 'fixture-shipment', sourceType: 'CONTAINER_ALLOCATION', sourceId: 'fixture-container', amount: 100, currency: 'USD', status: 'APPROVED', userId: 'fixture-user' },
    { id: 'fixture-orphan-ledger-charge', shipmentId: 'fixture-shipment', sourceType: 'LEDGER_ENTRY', sourceId: 'missing-ledger-source', amount: 5, currency: 'USD', status: 'APPROVED', userId: 'fixture-user' },
    { id: 'fixture-owner-charge', shipmentId: 'fixture-reassigned-shipment', sourceType: 'SHIPMENT', sourceId: 'fixture-source', amount: 25, currency: 'XYZ', status: 'APPROVED', userId: 'fixture-old-user' },
  ];
  const shipments = [
    { id: 'fixture-shipment', userId: 'fixture-user', paymentMode: 'DUE', paymentStatus: 'PENDING' },
    { id: 'fixture-reassigned-shipment', userId: 'fixture-new-user', paymentMode: 'DUE', paymentStatus: 'PENDING' },
    { id: 'fixture-cash-label-no-payment', userId: 'fixture-user', paymentMode: 'CASH', paymentStatus: 'COMPLETED' },
  ];
  const invoices = [
    { id: 'fixture-invoice-arithmetic', userId: 'fixture-user', status: 'SENT', currency: 'USD', lines: [70, 20], subtotal: 100, discount: 0, tax: 0, total: 100, paid: 0, remaining: 100, fxRate: null },
    { id: 'fixture-paid-without-application', userId: 'fixture-user', status: 'PAID', currency: 'USD', lines: [100], subtotal: 100, discount: 0, tax: 0, total: 100, paid: 0, remaining: 100, fxRate: null },
    { id: 'fixture-legacy-paid-amount', userId: 'fixture-user', status: 'PAID', currency: 'USD', lines: [50], subtotal: 50, discount: 0, tax: 0, total: 50, paid: 0, remaining: 50, fxRate: null },
    { id: 'fixture-fx-missing', userId: 'fixture-user', status: 'SENT', currency: 'AED', lines: [10], subtotal: 10, discount: 0, tax: 0, total: 10, paid: 0, remaining: 10, fxRate: null },
  ];
  const payments = [{ id: 'fixture-payment', userId: 'fixture-user', amount: 100, currency: 'USD', shipmentId: 'fixture-shipment' }];
  const allocations = [
    { id: 'fixture-allocation-usd', paymentId: 'fixture-payment', invoiceId: 'fixture-paid-without-application', amount: 25 },
    { id: 'fixture-allocation-aed', paymentId: 'fixture-payment', invoiceId: 'fixture-fx-missing', amount: 5 },
  ];
  const refundPayments = [
    { id: 'fixture-refund-1', refundOfPaymentId: 'fixture-original-payment', userId: 'fixture-user', amount: 60, currency: 'USD', status: 'COMPLETED' },
    { id: 'fixture-refund-2', refundOfPaymentId: 'fixture-original-payment', userId: 'fixture-user', amount: 60, currency: 'USD', status: 'REFUNDED' },
    { id: 'fixture-refund-orphan', refundOfPaymentId: 'missing-original-payment', userId: 'fixture-user', amount: 1, currency: 'USD', status: 'COMPLETED' },
  ];
  const originalPayments = [{ id: 'fixture-original-payment', userId: 'fixture-user', amount: 100, currency: 'USD' }];
  const bankObservations = [
    { id: 'fixture-plaid-observation', source: 'PLAID', ledgerEntryId: 'fixture-expense' },
    { id: 'fixture-bank-reconciliation', source: 'BANK_RECONCILIATION:PLAID', ledgerEntryId: 'fixture-expense' },
  ];
  const optionalRelations = [{ id: 'fixture-office-expense-orphan', relation: 'OfficeExpense.recordedById', targetExists: false }];
  const requiredRelations = [{ id: 'fixture-payment', relation: 'Payment.userId', targetExists: true }];
  const userEntries = [
    { id: 'fixture-user-entry-1', userId: 'fixture-user', type: 'DEBIT', amount: 100, balance: 100, date: '2026-01-01', createdAt: '2026-01-01', metadata: {} },
    { id: 'fixture-stale-customer-balance', userId: 'fixture-user', type: 'CREDIT', amount: 20, balance: 90, date: '2026-01-02', createdAt: '2026-01-02', metadata: {} },
    { id: 'fixture-allocation-only', userId: 'fixture-user', type: 'CREDIT', amount: 10, balance: 80, date: '2026-01-03', createdAt: '2026-01-03', metadata: { isPaymentAllocation: true } },
  ];
  const companyEntries = [
    { id: 'fixture-company-entry', companyId: 'fixture-company', type: 'CREDIT', amount: 100, balance: -100, date: '2026-01-01', createdAt: '2026-01-01', reference: null },
    { id: 'fixture-stale-expense-company-link', companyId: 'fixture-company', type: 'DEBIT', amount: 100, balance: 0, date: '2026-01-02', createdAt: '2026-01-02', reference: 'shipment-expense:missing-customer-entry' },
  ];
  const transferRefs = [{ id: 'fixture-stale-transfer', entryId: 'missing-ledger-entry' }];
  const knownLedgerIds = new Set(userEntries.map((entry) => entry.id));
  const portalPayments = [{ id: 'fixture-portal-receipt', amount: 10, paymentDate: '2026-01-01' }];
  const officeExpenses = [
    { id: 'fixture-office-pending', amount: 25, currency: 'USD', status: 'PENDING' },
    { id: 'fixture-office-paid', amount: 50, currency: 'USD', status: 'PAID' },
  ];
  const sourceCharges = new Map<string, typeof charges>();
  for (const charge of charges.filter((item) => item.sourceId && item.status !== 'VOID')) {
    const key = `${charge.sourceType}:${charge.sourceId}:${charge.shipmentId}`;
    sourceCharges.set(key, [...(sourceCharges.get(key) ?? []), charge]);
  }

  let evidence: Record<string, unknown>[] = [];
  switch (check.ruleId) {
    case 'FIN-CHARGE-SOURCE-DUPLICATE':
      evidence = [...sourceCharges.values()].filter((group) => group.length > 1).map((group) => ({ evidenceId: group[0].id }));
      break;
    case 'FIN-CHARGE-CONTAINER-OVERLAP':
      evidence = charges.filter((charge) => charge.sourceType === 'LEDGER_ENTRY' && charge.status !== 'VOID')
        .flatMap((ledger) => charges.filter((allocation) => allocation.sourceType === 'CONTAINER_ALLOCATION'
          && allocation.status !== 'VOID' && allocation.shipmentId === ledger.shipmentId
          && allocation.currency === ledger.currency && allocation.amount === ledger.amount)
          .map((allocation) => ({ evidenceId: `${ledger.id}:${allocation.id}` })));
      break;
    case 'FIN-INVOICE-ARITHMETIC':
      evidence = invoices.filter((invoice) => {
        const lineSum = invoice.lines.reduce((sum, amount) => sum + amount, 0);
        return Math.abs(lineSum - invoice.subtotal) > 0.01
          || Math.abs(invoice.subtotal - invoice.discount + invoice.tax - invoice.total) > 0.01
          || Math.abs(invoice.total - invoice.paid - invoice.remaining) > 0.01;
      }).map((invoice) => ({ invoiceId: invoice.id }));
      break;
    case 'FIN-INVOICE-STATUS-RESIDUAL':
      evidence = invoices.filter((invoice) => invoice.total > 0 && ((invoice.status === 'PAID' && Math.abs(invoice.remaining) > 0.01)
        || (invoice.status === 'PARTIALLY_PAID' && (invoice.paid <= 0 || invoice.remaining <= 0))))
        .map((invoice) => ({ invoiceId: invoice.id }));
      break;
    case 'FIN-CHARGE-MULTIPLE-ACTIVE-INVOICES':
      evidence = [];
      break;
    case 'FIN-PAID-INVOICE-WITHOUT-APPLICATION':
      evidence = invoices.filter((invoice) => invoice.status === 'PAID'
        && allocations.filter((allocation) => allocation.invoiceId === invoice.id).reduce((sum, allocation) => sum + allocation.amount, 0) === 0)
        .map((invoice) => ({ invoiceId: invoice.id }));
      break;
    case 'FIN-INVOICE-APPLICATION-DRIFT':
      evidence = invoices.filter((invoice) => Math.abs(invoice.paid
        - allocations.filter((allocation) => allocation.invoiceId === invoice.id).reduce((sum, allocation) => sum + allocation.amount, 0)) > 0.01)
        .map((invoice) => ({ invoiceId: invoice.id }));
      break;
    case 'FIN-PAYMENT-OVERALLOCATED':
      evidence = payments.filter((payment) => allocations.filter((allocation) => allocation.paymentId === payment.id)
        .reduce((sum, allocation) => sum + allocation.amount, 0) > payment.amount + 0.01)
        .map((payment) => ({ paymentId: payment.id }));
      break;
    case 'FIN-REFUND-LINK-AND-CUMULATIVE-CAP': {
      evidence = refundPayments.filter((refund) => {
        const original = originalPayments.find((payment) => payment.id === refund.refundOfPaymentId);
        return !original || original.userId !== refund.userId || original.currency !== refund.currency
          || refundPayments.filter((candidate) => candidate.refundOfPaymentId === refund.refundOfPaymentId)
            .reduce((sum, candidate) => sum + candidate.amount, 0) > original.amount + 0.01;
      }).map((refund) => ({ evidenceId: refund.id }));
      break;
    }
    case 'FIN-COMPLETED-RECEIPT-UNAPPLIED':
      evidence = payments.filter((payment) => allocations.filter((allocation) => allocation.paymentId === payment.id)
        .reduce((sum, allocation) => sum + allocation.amount, 0) < payment.amount - 0.01)
        .map((payment) => ({ paymentId: payment.id }));
      break;
    case 'FIN-PAYMENT-INVOICE-OWNER-MISMATCH':
      evidence = allocations.filter((allocation) => {
        const payment = payments.find((item) => item.id === allocation.paymentId);
        const invoice = invoices.find((item) => item.id === allocation.invoiceId);
        return payment && invoice && payment.userId !== undefined && payment.userId !== invoice.userId;
      }).map((allocation) => ({ allocationId: allocation.id }));
      break;
    case 'FIN-PAYMENT-ALLOCATION-CURRENCY-MISMATCH':
      evidence = allocations.filter((allocation) => payments.find((payment) => payment.id === allocation.paymentId)?.currency
        !== invoices.find((invoice) => invoice.id === allocation.invoiceId)?.currency)
        .map((allocation) => ({ allocationId: allocation.id }));
      break;
    case 'FIN-CHARGE-ORPHANED-LEDGER-SOURCE':
      evidence = charges.filter((charge) => charge.sourceType === 'LEDGER_ENTRY' && charge.sourceId !== null
        && !new Set([...knownLedgerIds, 'fixture-expense']).has(charge.sourceId))
        .map((charge) => ({ chargeId: charge.id }));
      break;
    case 'FIN-BANK-OBSERVATION-MULTIPLE-LEDGER-LINKS':
      evidence = [...new Set(bankObservations.map((observation) => observation.ledgerEntryId))]
        .filter((ledgerEntryId) => bankObservations.filter((observation) => observation.ledgerEntryId === ledgerEntryId).length > 1)
        .map((ledgerEntryId) => ({ ledgerEntryId }));
      break;
    case 'FIN-ORPHANED-OPTIONAL-FOREIGN-KEYS':
      evidence = optionalRelations.filter((relation) => !relation.targetExists).map((relation) => ({ evidenceId: relation.id, relation: relation.relation }));
      break;
    case 'FIN-ORPHANED-REQUIRED-FOREIGN-KEYS':
      evidence = requiredRelations.filter((relation) => !relation.targetExists).map((relation) => ({ evidenceId: relation.id, relation: relation.relation }));
      break;
    case 'FIN-LEGACY-PAID-AMOUNT-BACKFILL':
      evidence = invoices.filter((invoice) => invoice.status === 'PAID' && invoice.total > 0
        && (invoice.paid === 0 || invoice.remaining >= invoice.total - 0.01))
        .map((invoice) => ({ invoiceId: invoice.id }));
      break;
    case 'FIN-CUSTOMER-LEDGER-BALANCE': {
      const running = new Map<string, number>();
      for (const entry of [...userEntries].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))) {
        const previous = running.get(entry.userId) ?? 0;
        const excluded = entry.metadata.isPaymentAllocation === true;
        const expected = excluded ? previous : previous + (entry.type === 'DEBIT' ? entry.amount : -entry.amount);
        running.set(entry.userId, expected);
        if (Math.abs(entry.balance - expected) > 0.01) evidence.push({ ledgerEntryId: entry.id });
      }
      break;
    }
    case 'FIN-COMPANY-LEDGER-BALANCE': {
      const running = new Map<string, number>();
      for (const entry of [...companyEntries].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))) {
        const expected = (running.get(entry.companyId) ?? 0) + (entry.type === 'DEBIT' ? entry.amount : -entry.amount);
        running.set(entry.companyId, expected);
        if (Math.abs(entry.balance - expected) > 0.01) evidence.push({ companyLedgerEntryId: entry.id });
      }
      break;
    }
    case 'FIN-TRANSFER-STALE-ENTRY-REFERENCE':
      evidence = transferRefs.filter((transfer) => !knownLedgerIds.has(transfer.entryId)).map((transfer) => ({ transferId: transfer.id }));
      break;
    case 'FIN-COMPANY-SETTLED-FLAG-WITHOUT-PAYOUT':
      evidence = [];
      break;
    case 'FIN-STALE-EXPENSE-COMPANY-LINK':
      evidence = companyEntries.filter((entry) => typeof entry.reference === 'string'
        && entry.reference.startsWith('shipment-expense:')
        && !knownLedgerIds.has(entry.reference.slice('shipment-expense:'.length)))
        .map((entry) => ({ companyLedgerEntryId: entry.id }));
      break;
    case 'FIN-OWNER-CURRENCY-MISMATCH':
      evidence = charges.filter((charge) => shipments.find((shipment) => shipment.id === charge.shipmentId)?.userId !== charge.userId
        || !['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY', 'CNY', 'AED', 'AFN'].includes(charge.currency))
        .map((charge) => ({ evidenceId: charge.id }));
      evidence.push(...invoices.filter((invoice) => invoice.currency !== 'USD' && (!invoice.fxRate || invoice.fxRate <= 0))
        .map((invoice) => ({ invoiceId: invoice.id })));
      break;
    case 'FIN-NONFINITE-MONEY-AMOUNTS':
      evidence = charges.filter((charge) => !Number.isFinite(charge.amount)).map((charge) => ({ evidenceId: charge.id }));
      evidence.push(...payments.filter((payment) => !Number.isFinite(payment.amount)).map((payment) => ({ paymentId: payment.id })));
      break;
    case 'FIN-FRACTIONAL-CENT-AMOUNTS':
      evidence = [...charges.filter((charge) => Math.abs(charge.amount * 100 - Math.round(charge.amount * 100)) > 0.000001)
        .map((charge) => ({ evidenceId: charge.id })),
      ...payments.filter((payment) => Math.abs(payment.amount * 100 - Math.round(payment.amount * 100)) > 0.000001)
        .map((payment) => ({ paymentId: payment.id }))];
      break;
    case 'FIN-MIXED-CURRENCY-CUSTOMER-LEDGER':
      evidence = [];
      break;
    case 'FIN-BANK-REMOVED-IMPORT-LINK':
      evidence = [];
      break;
    case 'FIN-CONTAINER-VENDOR-INVOICE-BOUNDARY':
      evidence = [{ containerInvoiceId: 'fixture-vendor-document' }];
      break;
    case 'FIN-PORTAL-ACCOUNT-BOUNDARY':
      evidence = portalPayments.map((payment) => ({ portalPaymentRecordId: payment.id }));
      break;
    case 'FIN-OPEX-STATUS-SCOPE':
      evidence = officeExpenses.map((expense) => ({ evidenceId: expense.id }));
      break;
    case 'FIN-CASH-MODE-NOT-RECEIPT':
      evidence = shipments.filter((shipment) => shipment.paymentMode === 'CASH' && shipment.paymentStatus === 'COMPLETED'
        && !payments.some((payment) => payment.shipmentId === shipment.id))
        .map((shipment) => ({ shipmentId: shipment.id }));
      break;
    default:
      throw new Error(`No synthetic fixture analyzer exists for ${check.ruleId}.`);
  }
  const status = check.classification === 'informational_boundary' ? 'needs_decision' : evidence.length ? 'findings' : 'pass';
  return record(status, check, evidence.length, evidence.slice(0, sampleLimit), check.reason);
}

async function databaseResults(databaseUrl: string) {
  const prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } }, log: [] });
  try {
    return await prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
      const catalog = await tx.$queryRawUnsafe<Array<{ table_name: string; column_name: string }>>(
        `SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = current_schema()`,
      );
      const actualColumns = new Set(catalog.map((column) => `${column.table_name}.${column.column_name}`));
      const schemaChecks = await Promise.all(expectedSchema.map(async (expected) => {
        const rows = await tx.$queryRawUnsafe<Array<{ present: boolean }>>(expected.sql);
        return { object: expected.name, status: rows[0]?.present ? 'present' : 'missing' };
      }));
      const missingColumns = [...requiredColumns].filter((column) => !actualColumns.has(column));
      const results: BaselineFinding[] = [];

      for (const check of checks) {
        const missing = check.required.filter((column) => !actualColumns.has(column));
        if (missing.length) {
          results.push(record('schema_gap', check, 0, [], `Required database object(s) missing: ${missing.join(', ')}`));
          continue;
        }

        const savepoint = `finance_check_${results.length}`;
        await tx.$executeRawUnsafe(`SAVEPOINT ${savepoint}`);
        try {
          const rows = await tx.$queryRawUnsafe<Array<{ count: bigint | number; samples: unknown[] }>>(check.sql);
          const count = Number(rows[0]?.count ?? 0);
          if (!Number.isSafeInteger(count) || count < 0) {
            throw new Error('The database returned an invalid aggregate count.');
          }
          const samples = Array.isArray(rows[0]?.samples) ? rows[0].samples : [];
          const evidenceIds = samples.map((sample) => sample && typeof sample === 'object'
            ? (sample as Record<string, unknown>).invoiceId
              ?? (sample as Record<string, unknown>).ledgerEntryId
              ?? (sample as Record<string, unknown>).companyLedgerEntryId
              ?? (sample as Record<string, unknown>).paymentId
              ?? (sample as Record<string, unknown>).shipmentId
              ?? (sample as Record<string, unknown>).transferId
              ?? (sample as Record<string, unknown>).containerInvoiceId
              ?? (sample as Record<string, unknown>).portalPaymentRecordId
              ?? (sample as Record<string, unknown>).evidenceId
              ?? sample
            : sample);
          const resultStatus = check.classification === 'informational_boundary'
            ? 'needs_decision'
            : count > 0 ? 'findings' : 'pass';
          results.push(record(resultStatus, check, count, evidenceIds, check.reason));
          await tx.$executeRawUnsafe(`RELEASE SAVEPOINT ${savepoint}`);
        } catch (error) {
          await tx.$executeRawUnsafe(`ROLLBACK TO SAVEPOINT ${savepoint}`);
          await tx.$executeRawUnsafe(`RELEASE SAVEPOINT ${savepoint}`);
          results.push(record('error', check, 0, [], safeError(error)));
        }
      }
      const migrationTablePresent = schemaChecks.some((item) => item.object === 'table:_prisma_migrations' && item.status === 'present');
      const appliedMigrations = migrationTablePresent
        ? await tx.$queryRawUnsafe<Array<{ migration_name: string }>>(`SELECT migration_name FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL ORDER BY started_at DESC LIMIT 1`)
        : [];
      const actualMigration = appliedMigrations[0]?.migration_name ?? null;
      const migrationHistoryStatus = !migrationTablePresent ? 'missing'
        : actualMigration === schemaVersion ? 'current'
        : actualMigration === null ? 'empty'
        : 'version_mismatch';
      const schemaStatus = schemaChecks.every((item) => item.status === 'present') && missingColumns.length === 0 && migrationHistoryStatus === 'current'
        ? 'compatible'
        : 'schema_gap';
      return { schemaChecks, schemaStatus, migrationHistory: { expectedLatest: schemaVersion, actualLatest: actualMigration, status: migrationHistoryStatus }, results };
    }, { timeout: 120_000, maxWait: 10_000 });
  } finally {
    await prisma.$disconnect();
  }
}

async function main() {
  const mode = parseArgs();
  let schema: SchemaResult;
  let results: BaselineFinding[];

  if (mode === 'fixture') {
    schema = {
      schemaStatus: 'not_measured_fixture',
      schemaChecks: expectedSchema.map(({ name }) => ({ object: name, status: 'not_measured_fixture' })),
      migrationHistory: { expectedLatest: schemaVersion, actualLatest: null, status: 'not_measured_fixture' },
    };
    results = checks.map(fixtureResult);
  } else {
    const databaseUrl = process.env.FINANCE_BASELINE_DATABASE_URL;
    if (!databaseUrl) {
      throw new Error('Set FINANCE_BASELINE_DATABASE_URL to the specifically authorized database target. Connection strings are never printed.');
    }
    const database = await databaseResults(databaseUrl);
    schema = database;
    results = database.results;
  }

  const summary = results.reduce<Record<Status, number>>((counts, result) => {
    counts[result.status] += 1;
    return counts;
  }, { pass: 0, findings: 0, needs_decision: 0, schema_gap: 0, error: 0 });

  const databaseIncomplete = mode === 'database'
    && (schema.schemaStatus !== 'compatible' || summary.error > 0 || summary.schema_gap > 0);
  const output = {
    contractVersion: 1,
    runId: randomUUID(),
    sourceRevision,
    sourceFingerprint,
    schemaVersion,
    asOf: new Date().toISOString(),
    measurementMode: mode === 'fixture' ? 'synthetic_fixture' : 'authorized_read_only_database',
    accessMode: mode === 'fixture' ? 'no_database_access' : 'repeatable_read_transaction_read_only',
    sampleLimit,
    realDataCounts: mode === 'fixture' ? 'not_measured'
      : databaseIncomplete ? 'partial_due_to_schema_or_query_errors'
      : 'measured_in_authorized_read_only_transaction',
    schema,
    summary,
    findings: results,
  };
  process.stdout.write(`${JSON.stringify(output, null, 2)}\n`);
  if (summary.error > 0 || summary.schema_gap > 0) process.exitCode = 2;
}

main().catch((error) => {
  process.stderr.write(`${JSON.stringify({
    contractVersion: 1,
    runId: randomUUID(),
    sourceRevision,
    sourceFingerprint,
    schemaVersion,
    asOf: new Date().toISOString(),
    measurementMode: 'runner_failure',
    error: safeError(error),
  })}\n`);
  process.exitCode = 1;
});
