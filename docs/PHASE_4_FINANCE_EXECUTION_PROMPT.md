# Phase 4 execution prompt: Customer receipts, allocations, refunds, and settlement

Execute Phase 4 of the JACXI Shipping finance remediation plan end to end. Implement the customer settlement workflows, connect their current callers, verify actual financial outcomes, and deliver persistent, reviewable results. Do not stop at a proposal, unused service, status-only workaround, or another prompt.

## 1. Context, purpose, and prerequisites

JACXI Shipping manages vehicle purchases and shipping services, operational expenses, customer charges and invoices, customer account balances, supplier obligations, and payments. Its customer settlement paths currently use different definitions of paid debt, receipt allocation, refund, and shipment completion.

The project objective is a consistent financial system in which each economic event is posted once, every application identifies the obligation it settles, reversals preserve history, and balances and statuses reconcile to the underlying facts. This phase addresses customer settlement; supplier payouts, bank matching, report redesign, and historical repair remain separate work packages.

Read the [financial investigation and phased plan](./FINANCE_INVOICING_LEDGER_MAP.md). Findings were initially recorded against revision `27aa6e4`; verify them against the current checkout before changing code. Previous source checks with mocked adapters reproduced an expense invoice marked paid while its customer debt remained outstanding, refunds exceeding actual receipts, repeated refunds with the same key, and bulk-paid status without financial settlement. These are source-level findings, not production exposure counts or real PostgreSQL verification.

Primary gaps:

- **G02:** Invoice paid status can commit without the receipt/application needed to settle customer debt, with accounting changes in a separate transaction.
- **G03:** Refund direction, refundable limits, cumulative tracking, replay protection, and related state are inconsistent.
- **G04:** Single, bulk, direct status, and automated actions have different financial effects and transition rules.
- **G06:** Invoice applications, shipment allocations, partial payments, and charge settlement do not conserve or target the same amounts.

Consume Phase 3's exact purchase/debt/invoice relationships to finish the customer-settlement portions of **G05** and **G07**. Do not declare them closed without testing purchase receipts and invoice-specific settlement end to end.

Verify actual prerequisite results, not merely their existence as prompts:

1. **Phase 1:** Confirmed accounting policies, field meanings, recognition points, refundable-credit rules, currency/FX rules, portal boundaries, and migration coverage. Proposed/deferred core policies cannot authorize monetary behavior.
2. **Phase 2:** Implemented atomic posting, economic/request identity, balance projection, FX snapshots, reversal mechanism, posting-state validation, and mandatory financial audit.
3. **Phase 3:** Canonical charges, issued document snapshots, source/debt/line identity, purchase treatment, and signed credit/supplement adjustment relationships.

The [Phase 1 prompt](./PHASE_1_FINANCE_EXECUTION_PROMPT.md), [Phase 2 prompt](./PHASE_2_FINANCE_EXECUTION_PROMPT.md), and [Phase 3 prompt](./PHASE_3_FINANCE_EXECUTION_PROMPT.md) are specifications, not evidence of completed implementations. If a required prerequisite is missing, identify the exact blocker, finish independent authorized work, and do not invent an approved policy or claim complete settlement integrity.

The investigated stack is Next.js, TypeScript, Prisma, and PostgreSQL, with Windows command/path conventions. Follow current project guidance, installed framework documentation, package scripts, and existing patterns. Preserve unrelated worktree changes.

## 2. Expert role and responsibilities

Act as a senior financial-systems engineer specializing in accounts receivable, customer receipts and credit applications, refunds, transactional allocation, PostgreSQL concurrency, and typed service/API integration.

Own correctness from receipt evidence through account posting, invoice/charge applications, shipment financial state, refunds, reversals, and audit history. Distinguish economic obligation, billed document, received money, available customer credit, applied money, and returned money. A payment method or status label alone is not proof of cash received or refunded.

Keep customer and supplier accounting independent. Preserve issued financial snapshots and original receipts. Do not manufacture cash, erase old facts, or repair accounting through UI labels. Reuse the prior phases' foundations and connect public workflows rather than creating a parallel payment implementation.

## 3. Objectives, scope, and source map

**Objective:** Ensure every confirmed customer receipt affects the account once, every application settles only its identified obligation, and invoice/charge/shipment financial states and customer balances remain consistent after full or partial settlement, credit use, refund, reversal, retry, or concurrent change.

| Gap | Required outcome | Boundary |
| --- | --- | --- |
| G02 | One atomic settlement operation persists receipt/credit applications, ledger effects, statuses, and audit; paid state requires sufficient valid settlement evidence. | Do not create a fictitious receipt to preserve an old PAID label. |
| G03 | Distinguish cash refunds, credit notes, and reversals; cap and record cumulative refundable amounts with durable identity and exact application reversal. | No live external money movement or historical refund repair is implied by this implementation task. |
| G04 | Single, bulk, direct API, and affected automated financial transitions use the same validated commands. | Broader scheduling/email/interface redesign stays in Phase 7. |
| G06 | Allocate one conserved receipt/credit amount to explicit eligible obligations; partial invoices remain payable and overpayment remains traceable credit. | Do not allocate an entire receipt independently to both shipment and invoice debt. |
| G05 settlement dependency | Apply purchase receipts to the exact purchase obligation and its invoice representation under the confirmed policy. | Do not duplicate purchase debt or silently exclude invoiced purchase amounts from settlement. |
| G07 settlement dependency | Only the selected invoice/line/charge/debt receives the application or settlement metadata. | A shared shipment or container does not authorize settling another invoice. |

### Starting points to inspect

| Area | Existing source |
| --- | --- |
| Records and constraints | [Schema](../prisma/schema.prisma), [migration history](../prisma/migrations), [payment/allocation migration](../prisma/migrations/20260911000000_phase1_payment_invoice_fk_and_reconciliation/migration.sql) |
| Customer receipt posting | [Record-payment API](../src/app/api/ledger/payment/route.ts), [record-payment screen](../src/app/dashboard/finance/record-payment/page.tsx) |
| Invoice settlement and mutation | [Invoice API](../src/app/api/invoices/[id]/route.ts), [invoice detail screen](../src/app/dashboard/invoices/[id]/page.tsx), [invoice transition rules](../src/lib/billing/invoice-status.ts) |
| Refunds and bulk actions | [Refund API](../src/app/api/invoices/[id]/refund/route.ts), [bulk invoice API](../src/app/api/bulk/invoices/route.ts), [invoice list](../src/app/dashboard/invoices/page.tsx) |
| Customer ledger | [Ledger API](../src/app/api/ledger/route.ts), [entry mutation](../src/app/api/ledger/[id]/route.ts), [balance helper](../src/lib/user-ledger.ts), [account summary](../src/app/api/ledger/summary/route.ts) |
| Charge and billing consumers | [Charge helpers](../src/lib/billing/shipment-charges.ts), [shipment charge API](../src/app/api/shipments/[id]/charges/route.ts), [billing tab](../src/components/shipments/ShipmentBillingTab.tsx) |
| Creation and automation | [Shipment intake](../src/app/api/shipments/route.ts), [invoice generation](../src/app/api/invoices/generate/route.ts), [auto-invoice service](../src/lib/services/auto-invoice.ts) |
| Money, audit, and alternate callers | [Money helpers](../src/lib/financial/money.ts), [FX snapshot](../src/lib/financial/fx-snapshot.ts), [audit helper](../src/lib/audit.ts), [entity audit helpers](../src/lib/entity-audit-history.ts), [MCP provider](../mcps/jacxishipping/src/data-provider.ts) |
| Tests and commands | [Financial helper tests](../src/lib/financial-gaps-resolution.test.ts), [charge tests](../src/lib/billing/shipment-charges.test.ts), [workflow tests](../src/app/api/workflow-routes.test.ts), [package scripts](../package.json) |

Recheck all current writers and direct callers. Inspect provider/webhook and mobile adapters if they can record or change customer settlements; do not assume they exist or implement a new provider integration unnecessarily. Portal-only payments remain separate unless Phase 1 explicitly defines a settlement bridge.

## 4. Detailed functional requirements

### A. Receipt, application, and refund contract

- Define receipt identity and its lifecycle separately from invoice, charge-review, shipment, and provider status. Only confirmed, usable receipts or approved identified credit sources may settle obligations; pending/failed/cancelled requests must not create usable funds.
- Preserve the true actor, debtor/account, economic identity, method, reference, amount/currency, effective date, FX snapshot, and source evidence. Keep raw external identifiers as provenance rather than treating every reference string as globally unique cash.
- Define field semantics for gross received cash, cash returned, reversed receipts, net usable funds, current applications, unapplied credit, non-cash credit applications, remaining obligation, and refundable cash. Do not use one ambiguous amountPaid field to imply both cash collected and every form of settlement without an explicit compatibility contract.
- Express conservation in one compatible currency: confirmed usable receipt funds less recorded cash refunds/reversals must equal net active applications plus unapplied receipt value. Non-cash credits require their own provenance and cannot increase refundable cash merely because they settle an invoice.
- Treat invoice and shipment allocations as views of the same application, not two independent budgets. Their attributed line amounts must reconcile without counting the money twice.
- Reuse existing relations when sufficient, adding only justified compatible fields/constraints for exact applications, refund/reversal lineage, and valid account scope. Foreign keys alone do not prove amount conservation or protect concurrent application limits.
- The current investigated Payment model requires a primary shipment. Support legitimate multi-shipment receipts and, where approved, deposits without a shipment through a compatible model/command contract. Never invent a shipment ID or attach funds to an unrelated shipment just to satisfy storage.
- Preserve accurate method semantics. Inspect the mismatch between accepted receipt methods and stored PaymentMethod values; CASH/CHECK/WIRE must not silently become BANK_TRANSFER. Use explicit compatible mappings or justified additive enum/storage changes and update dependent types/callers.

### B. Confirmed receipt posting and credit use

- One confirmed receipt creates one account-level CREDIT under the current customer convention. A shipment allocation marker has no second account impact. Applying already received funds must not post another receipt CREDIT.
- Link or post the exact receivable at its Phase 1/3 recognition point. Paying an expense-only invoice must settle its already posted debt, not subtract that debt from the amount of cash that needs evidence. Do not create duplicate debt merely because the invoice is being paid.
- Applying an existing deposit/credit changes its available application capacity and invoice settlement state; it does not create new cash. Available credit must be traceable and spendable under the confirmed policy, not guessed solely from the latest negative net account balance.
- Example: a $100 deposit creates $100 customer credit once; later a valid $100 invoice/debt and application settle it. If both postings already exist, applying the deposit does not post another debit/credit pair. Final account and application totals must agree.
- An invoice requesting PAID must invoke the supported receive/apply/settle command with payment evidence or already identified available credit. A status-only request cannot fabricate receipt amount, method, or payment date. Preserve a useful workflow through an explicit adapter or actionable validation; simply disabling every settlement action is not completion.
- Allow a legitimate overpayment as traceable unapplied receipt credit under policy. Return actual applied and unapplied amounts, identities, and committed balances. Do not silently discard the excess, allocate it to an unrelated invoice, or mislabel it as refunded.
- If payment before invoice issue or before any shipment is supported, record the funds without inventing billed debt. If unissued drafts cannot receive applications, keep the receipt unapplied or use the approved issue-and-apply command explicitly.

### C. Exact allocation and partial settlement

- Allocate to validated invoice/line/charge/debt targets belonging to the customer and permitted currency/account scope. An invoiceId must constrain the selected operation, not merely prioritize an otherwise unrelated candidate list.
- Multiple invoices may share a shipment, and multiple shipments may share a container. Neither relationship authorizes taking a receipt intended for one obligation and applying it to another.
- Include valid partially paid invoices. Derive residual amount from authoritative net applications and adjustments; do not reapply total invoice value or omit an invoice because its status changed after an earlier receipt.
- Use the Phase 3 line/charge identity for purchase versus shipping/expense categories and multi-shipment lines. Do not infer obligations from free-form descriptions or blanket category flags. Honor the confirmed purchase policy: an invoiced purchase must have a consistent settlement representation.
- Billing-only/manual charges with no old ledger metadata must remain payable through their canonical debt identity. Do not reject payment solely because an older expense-debit query returns no rows.
- Define deterministic explicit-order or approved automatic-allocation behavior and preserve it in replay payloads. Equal/weighted distribution, if required, must use the shared minor-unit-conserving allocator. Do not depend on unspecified database row order.
- Handle invoice-level tax, discount, and signed adjustments consistently when attributing applications to shipment lines. Do not allocate invoice total independently of the amount attributed to its underlying obligations.
- Enforce applied amount limits per receipt/credit source and per obligation within the same transaction. An unapplied remainder is explicit; zero/negative effective applications, overapplication, or incompatible currency must have a defined rejection/no-op/credit outcome.
- Unapply/reallocate through identified history preserving operations. Moving money between invoice applications must not create received cash or erase a real receipt; its lineage and available funds must remain conserved.
- New eligibility, ownership changes, held/disputed charges, and stale draft/issue state must be revalidated transactionally. Do not settle a disputed charge or clear all pending expenses simply because another charge on the shipment was paid.

### D. Atomic invoice, charge, and shipment states

- Persist receipt/credit application identity, exact allocation records, required ledger effects, balances, invoice paid/remaining fields, affected charge/shipment state, and mandatory audit in one valid financial transaction. Remove the paid-status-first/separate-posting sequence.
- Compute results from the current transaction snapshot, including any permitted same-command document changes. Respect Phase 3 immutable issued amounts and adjustment rules; a payment request must not edit issued tax/discount/line amounts to make settlement fit.
- Derive financial states from authoritative obligations and applications. Do not make every charge PAID or every shipment COMPLETED when only one invoice/category is settled. Preserve independent review/dispute state and supplier-paid status.
- Define partial versus overdue precedence, paidDate/refund dates, open adjustments, future unbilled approved obligations, and zero/negative documents. If the model uses one enum for several dimensions, document and test a compatible precedence rule rather than losing overdue or disputed information silently.
- A shipment's payment state is separate from operational delivery/release state. Apply the confirmed financial scope/release policy, and do not change physical workflow state or supplier obligations as a side effect of recording a customer payment.
- Direct PAID/PARTIALLY_PAID/REFUNDED/VOID/CANCELLED requests, receipt-entry deletion/reversal, and linked invoice deletion must not bypass settlement rules. Preserve posted history and associated applications through the Phase 2 reversal mechanism.
- Voiding a document, crediting its price, unapplying a receipt, reversing a receipt, and returning cash are different operations. Do not delete charges or release them for rebilling while leaving contradictory customer applications or silently grant cash credit twice.

### E. Cash refunds, credit notes, and reversals

- Separate a price credit that reduces the obligation from a cash refund that returns confirmed money. Under the current customer sign convention, returning previously received cash normally posts an identified DEBIT reversing that receipt effect; reducing a price normally posts/link a credit adjustment. Apply the confirmed policy and test each effect instead of another receipt CREDIT.
- A cash refund alone does not cancel the sale or debt. Where still valid, the invoice obligation reopens when its receipt application is reversed. A cancellation-plus-refund workflow must link its credit/reversal and repayment effects distinctly; do not reopen cancelled debt or erase valid debt by guessing intent.
- Refund only net eligible confirmed cash, capped by prior refunds/reversals and protected in the transaction. For an invoice-specific refund, identify its refundable applied receipt value; other invoice applications and purely non-cash credits must not expand the limit.
- Preserve original receipts and application history. Persist refund identity, source receipts/applications, amount/currency, actor, reason, effective date, method/reference, and reversal lineage. Repeated or cumulative partial refunds must reconcile to the original funds, not just the latest request or invoice total.
- Unwind only the application portion corresponding to refunded/reversed funds. Split or reverse multi-invoice applications explicitly; do not subtract a refund from every related invoice or leave overapplied receipts after repayment.
- Define full/partial refund semantics from cumulative eligible receipt/application history and remaining valid obligations. Refunding all cash on a partially paid invoice does not mean its entire sale was cancelled; record the distinctions accurately.
- Preserve original FX evidence and record refund-date payout conversion separately where policy requires it. Do not reprice issued obligations or infer exchange gains/losses from a rounded current rate.
- Unapplied cash may be refundable under the approved customer-credit policy; a non-cash compensation credit is not automatically refundable money. Keep entitlement and audit lineage explicit.
- Use synthetic/local recording and provider fixtures by default. If an existing integration sends money externally, separate request/confirmation/failure states, reuse its durable operation identity, and do not claim a local database rollback can undo an external payout. No live bank/card refund is authorized merely by this prompt.

### F. Single, bulk, automated, and alternate caller parity

- Use shared customer receive/apply/unapply/refund/reverse/derive-state commands from the receipt API, invoice API, bulk actions, relevant automation, direct ledger mutations, and actual supported alternate callers. Remove status-only financial bypasses.
- Billing generation or CASH mode alone must not create PAID settlement. An automatic financial transition needs the same identifiable receipt/credit evidence and validation as a manual action.
- Bulk operations must validate permissions, targets, amounts, duplicate IDs, and identities. Define all-or-nothing or per-customer/item transaction semantics explicitly. If some items commit, return their exact outcomes and allow safe resume without replaying them as new events.
- A receipt covering several invoices has one source-funds budget. Do not give every item a copy of the full receipt or derive independent child keys that permit spending the same credit repeatedly.
- Preserve API behavior where valid, updating immediately dependent UI payloads/types/errors together. Show actual partial, applied, unapplied, and refundable amounts; do not silently coerce the user's intended method/category/currency.
- Replays return original committed identities and compatible result shapes after current authorization. A connection timeout or repeated submit must not record another receipt/refund or resend a notification as a new financial event.
- Protect simultaneous receipt/application/refund/reversal operations against overspending funds, over-settling debt, and stale state. Use the Phase 2 lock/version/constraint/retry strategy with a consistent lock order and bounded retries; recover outside an aborted PostgreSQL transaction.
- Keep company payouts and portal-only payments separate. A customer receipt must not alter supplier cost or supplier settlement state, and a portal receipt cannot be claimed as JACXI collection without an approved bridge.

### G. Integrity, compatibility, and scope constraints

- Authenticate, authorize, and validate at command boundaries before exposing replay results. Check actor, owner, currency, target identities, finite positive amounts, supported precision/methods, and required evidence. Reject invalid requested actions explicitly rather than skipping them or returning success-shaped defaults.
- Preserve true actor and original source; use no fabricated fallback identities. Make required financial audit atomic with the local posting and preserve original records. External notifications follow commit and do not determine whether the financial transaction existed.
- Keep schema changes additive and justified by exact application/refund identities and compatibility. Preserve historical migration checksums and existing payment-key protection; inspect duplicates/orphans before constraint enforcement and classify ambiguous legacy data for Phase 8.
- Do not fabricate old receipt evidence, bulk-regenerate invoices, rewrite production balances, or mark legacy PAID invoices reconciled from status alone. Missing reliable legacy linkage is an explicit exception, not a reason to invent an application.
- Use existing helpers, test runners, localization, validation, and project patterns. Restore dependencies after a selected check fails for missing tools; avoid a new payment platform/test framework or unrelated UI redesign.
- Use isolated synthetic PostgreSQL databases, verify the exact writable target, and avoid shared/production schema push/reset or fixture writes. Keep secrets and customer data out of reports and third-party systems.
- Do not commit, deploy, initiate live money movement, or run production historical repairs unless separately requested. Stop only task-owned temporary services and clean up their explicitly created test resources.

## 5. Execution framework

### Step A - Verify prerequisites and reproduce mismatches

1. Read actual Phase 1-3 artifacts, current source/schema/migrations, prior tests, and project/framework guidance.
2. Map every customer settlement writer and caller to its current receipt, ledger, application, status, and audit behavior. Preserve primary gap IDs and identify G05/G07 dependencies.
3. Reproduce the expense-only false-paid case, excess/repeated refund, partial invoice omission, purchase allocation mismatch, broad shipment retagging, and bulk status-only settlement on synthetic fixtures.
4. Record authoritative policy, legacy ambiguities, method/model limitations, and exact independent work versus blocked changes. Do not assume a prerequisite exists because it has a prompt.

### Step B - Define contracts and compatible relationships

1. Define receipt versus credit-source identity, exact application targets, source-funds conservation, refund entitlement, signed ledger effects, and state derivation.
2. Specify required fields and relations, debt recognition and purchase handling, cumulative refund/reversal history, unapplied amounts, and invoice/charge/shipment projection.
3. Define command and bulk transaction boundaries, replay payloads, concurrency protection, failure outcomes, and external-provider boundaries if actually present.
4. Implement only necessary compatible schema changes; verify fresh/upgrade fixtures and preserve historical facts and existing constraints.

### Step C - Implement connected receipt and allocation workflows

1. Connect record-payment and invoice-settlement actions to one receive/apply contract with exact Phase 3 debt links and Phase 2 posting foundations.
2. Support partial/multi-invoice/purchase applications, legitimate deposits/credit, manual canonical charges, and explicit overpayment without duplicate cash effects.
3. Derive committed balances and financial states from authoritative applications and independent open obligations. Remove blanket shipment/category settlement and the two-transaction PAID sequence.
4. Adapt immediate caller payloads, payment method mappings, errors, and response shapes. Preserve supported workflows through connected implementations rather than guards alone.

### Step D - Implement refunds, reversals, and caller consistency

1. Implement identified cash refund and price-credit/application-reversal workflows with cumulative limits and preserved original history.
2. Connect direct status, bulk, linked delete/reverse, and affected automatic transitions to the same commands. Prevent partial cleanup of payment/applications while ledger facts remain contradictory.
3. Make audit and local financial outcomes atomic; implement truthful provider-confirmation states only where an existing integration requires them.
4. Test same-key and different-key economic replay, conflicting payloads, multi-customer partial-result behavior, and refund/application races.

### Step E - Verify, review, and hand off

1. Run focused math/state/allocation unit tests and complete public route/service fixtures.
2. Verify PostgreSQL rollback, uniqueness, locking/version behavior, concurrent funds consumption, and compatible migrations using controlled overlapping execution.
3. Compare receipt/application/refund identities, net funds, customer balances, invoice residuals, charge/shipment states, unrelated-account isolation, and independent supplier facts.
4. Run relevant Prisma/client, lint, type, and existing regression checks; fix caused defects and retest the affected outcomes.
5. Review all settlement writers for bypasses, persist source-linked evidence and remaining exceptions, and update phase/gap status truthfully. Give Phase 6/7 consumers exact facts and caller contracts; leave historical repairs to Phase 8.

## 6. Quality assurance and measurable acceptance tests

Use the existing runners and synthetic fixtures. Record exact values, identities, row counts, statuses, and expected failures. Mocks may supplement calculation/route tests but cannot replace actual PostgreSQL tests of rollback, constraints, and concurrency.

| ID | Scenario | Required result |
| --- | --- | --- |
| P4-01 | $100 invoice entirely from already posted expense debt; receive/apply $100 | One receipt CREDIT, exact $100 application, zero residual/debt; no false-paid or extra expense DEBIT. |
| P4-02 | Pay $40 then $60 against a $100 invoice | $60 remains after first application; second finds the partial invoice and closes it; no duplicate cash or application. |
| P4-03 | Partially paid invoice becomes overdue | Correct residual and agreed overdue/partial precedence; invoice remains eligible for later payment. |
| P4-04 | $100 available deposit followed by $100 valid debt/invoice | Deposit is applied once without another receipt CREDIT; account and invoice settle consistently. |
| P4-05 | $30 identified available credit plus a new $70 receipt settles $100 | Traceable distinct sources, $100 total application, exactly $70 new cash effect. |
| P4-06 | $120 receipt against $100 obligation | $100 applied, $20 unapplied; one receipt identity; excess is neither lost nor forced onto another invoice. |
| P4-07 | Approved deposit receipt without existing invoice/shipment | Supported receipt retained unapplied or explicit documented unsupported outcome; no fake shipment/debt to satisfy storage. |
| P4-08 | One receipt spans several invoices and shipments | Net applications conserve funds; invoice/line/shipment attribution agrees without independent duplicate budgets. |
| P4-09 | Two invoices share shipment/container; only invoice A is targeted | Invoice B's debt/applications/metadata remain unchanged; invoiceId is a true scope constraint. |
| P4-10 | Invoiced purchase debt plus purchase receipt | Purchase obligation and invoice representation settle once under policy; no skipped purchase allocation or duplicate purchase DEBIT. |
| P4-11 | Canonical manual/system charge without old expense metadata | Valid linked obligation is payable; absence of a legacy shipment-expense row does not block payment. |
| P4-12 | Shipment has paid shipping charge plus unrelated purchase/supplement/disputed charge | Only selected obligations settle; other open or held states remain; shipment completion follows confirmed scope. |
| P4-13 | Apply, unapply, then reapply the same receipt | Receipt history retained; net capacity and applications conserved; no new cash posting. |
| P4-14 | Invoice line tax/discount/negative adjustments and multiple shipment shares | Attributed applications sum to the authoritative invoice obligation under Phase 3 signed arithmetic. |
| P4-15 | Cash refund against total $1,000 invoice with only $100 confirmed paid | $500 request rejected; only net eligible cash can be refunded; no new receipt CREDIT. |
| P4-16 | Refund $40 then $60 from one $100 eligible receipt | Cumulative $100 returned exactly; receipt/applications/refund state reconcile; further refund rejected. |
| P4-17 | Same refund key repeated; different key reused for the same identified refund event | One committed refund effect and stable identities; transport keys cannot bypass economic identity. |
| P4-18 | Cash refund versus price credit versus cancellation-plus-refund | Distinct ledger/application effects; cash return alone does not cancel valid debt; agreed cancellation does not leave phantom debt. |
| P4-19 | Receipt applied to invoices A and B; refund only A's eligible portion | Only identified application value unwound; B unchanged; total cash/applications still conserve funds. |
| P4-20 | Refund unapplied receipt credit versus non-cash compensation credit | Only authorized eligible cash is repayable; non-cash credit does not manufacture refundable funds. |
| P4-21 | Pending/failed/cancelled payment or unconfirmed provider refund | No usable funds, false cash repayment, or settled state; actual confirmation drives financial effect. |
| P4-22 | CASH/CHECK/WIRE and supported persisted methods | Accurate method retained with explicit mapping/validation; no silent conversion to bank transfer. |
| P4-23 | Foreign-currency receipt/application/refund and missing FX evidence | Conserved original/base amounts and captured rate lineage; invalid combinations rejected; no issued repricing. |
| P4-24 | Sequential receipt replay after debt already fully settled; conflicting payload | Same request returns original result despite zero current debt; changed payload conflicts without new effects. |
| P4-25 | Simultaneous same receipt key or same economic event via supported callers | One receipt/posting/application set and required audit; no double collection or unauthorized replay disclosure. |
| P4-26 | Different receipts race to settle the same debt | No overapplication or lost balance update; valid excess stays unapplied or explicit conflict per policy. |
| P4-27 | Two applications race to spend one deposit; refund races application | Available funds cannot be spent/refunded twice; both source and obligation limits remain valid. |
| P4-28 | Concurrent refund/reversal requests consume one refundable balance | Cumulative returned amount never exceeds entitlement; original facts and linked states survive. |
| P4-29 | Inject failure after receipt, application, ledger, status, balance, or audit write | Entire required local financial operation rolls back; no persisted PAID label or partial financial success. |
| P4-30 | Single/bulk/automated/direct-status settlement and multi-customer bulk failure/retry | Same financial commands/invariants; explicit full or per-item transaction outcomes; no replay of committed items. |
| P4-31 | Void/delete/reverse linked invoice or receipt with real applications | History preserved through supported reversal/credit/unapply commands; no orphaned payment or false charge/shipment settlement. |
| P4-32 | Invalid/foreign target, duplicate IDs, stale ownership/issue state, or unauthorized actor | Explicit failure or defined normalization; no silent skipped action, cross-account effect, or fabricated actor. |
| P4-33 | Fresh/upgrade migration and ambiguous legacy PAID/refunded records | Compatible data preserved; unsupported legacy evidence classified; no invented payments or status-only backfill. |
| P4-34 | Return committed result after notification failure; compare ledger/summary/customer views | Truthful receipt/refund outcome and consistent financial facts; notification failure does not duplicate or undo committed money. |

### Top-level acceptance criteria

| Criterion | Required evidence |
| --- | --- |
| A receipt affects the account once and remains conserved | P4-01, P4-04 through P4-08, P4-13, and P4-24 through P4-27 compare identities, cash effects, net applications, and unapplied amounts. |
| Partial/purchase/multi-invoice settlement targets exact obligations | P4-02, P4-03, P4-08 through P4-14 verify residuals and isolation, including G05/G07 consumer behavior. |
| Paid/partial/refunded states reflect actual settlement facts | P4-01 through P4-03, P4-12, P4-18, P4-21, and P4-29 through P4-31 reject unsupported status-only results. |
| Refunds return only eligible cash and preserve complete history | P4-15 through P4-20, P4-23, P4-28, and P4-31 verify signs, cumulative limits, application reversal, and lineage. |
| Every financial caller applies the same settlement contract | P4-22, P4-24, P4-25, P4-30, P4-32, and P4-34 verify method, authorization, replay, bulk/automation, and committed response behavior. |
| Concurrent requests and failures preserve balances and applications | Controlled real PostgreSQL P4-25 through P4-29 verify uniqueness, limits, transaction state, and rollback; migration compatibility is checked in P4-33. |

Use deterministic barriers/overlap for concurrency tests; sequential mocks or arbitrary sleeps do not establish transactional correctness. Compare row counts and lineage as well as totals: cancelling duplicate postings can hide duplicate business events numerically. Verify supplier amounts/payout state, unrelated customers, and portal-only balances remain unchanged.

When a mandatory test cannot run, record the exact command, missing prerequisite, attempted remedy, and unmet gate. Do not convert a mock result or code inspection into a passing PostgreSQL result.

## 7. Deliverables and output format

Deliver these six connected capabilities, reusing existing modules where suitable rather than creating six unnecessary services or documents:

1. **Customer receipt and credit-application service:** Confirmed receipt capture, exact source identity, accurate methods/FX, identified deposit/credit use, and one account effect with explicit unapplied amounts.
2. **Invoice and charge allocation model:** Conserved amount-level relationships among receipts/credits, invoice lines, canonical debt, charges, and shipment attribution, including partial and purchase settlement and reversible application history.
3. **Refund and settlement-reversal mechanism:** Cumulative entitlement limits, identified cash repayment versus price credit, preserved originals, exact application reversal, and supported provider-state boundaries without live money movement.
4. **Financial state derivation and shared transition controls:** Authoritative invoice/charge/shipment settlement projection and validated single/bulk/direct/automatic commands that do not fabricate payment evidence.
5. **Connected caller and compatibility adapters:** Existing APIs and immediately dependent UI/types/errors use the shared contracts, with method mapping, truthful per-item outcomes, durable retry identity, and explicit portal/supplier boundaries.
6. **Customer settlement regression and reconciliation evidence:** Focused tests plus real PostgreSQL migration, rollback, and controlled concurrency results demonstrating conserved funds, exact targets, residuals, audit, and independent-account isolation.

Provide the necessary code/schema/migration/caller changes, not unused interfaces. Persist a Phase 4 engineering report with source links, verified prerequisite state, contract/decision evidence, implementation, legacy compatibility, test results, exceptions, and downstream handoff. Keep transient logs and secrets out of the repository.

Use these report tables:

- **Coverage:** Gap/requirement | Previous mismatch | Implemented behavior | Connected callers | Test IDs | Complete/partial/blocked.
- **Financial facts:** Receipt/credit/refund/application concept | Monetary/sign meaning | Identity/scope | Derivation/limits | Currency/legacy policy.
- **Lifecycle:** Current condition | Requested command | Required evidence | Atomic effects | Derived states | Rejection/replay behavior.
- **Validation:** Test ID | Command/database mode | Fixture | Expected | Actual | Passed/failed/blocked.
- **Caller integration:** API/UI/job/adapter | Shared command | Old behavior replaced | Method/result compatibility | Remaining dependency.
- **Handoff:** Remaining issue | Owning phase/gap | Exact schema/command/fact contract | Blocker or evidence required.

Include a concise Mermaid diagram of the **implemented** receipt/credit -> exact applications -> ledger/state/audit transaction -> committed result flow, plus refund/unapply/reversal lineage and any real provider-confirmation boundary. Distinguish source funds from shipment/invoice attribution; do not present aspirational code as implemented.

Update the phase map to link real implementation/report/test results and accurately record primary-gap and G05/G07 closure status. The final response must lead with the verified outcome, link deliverables, summarize key financial acceptance results, state blocked/failed gates and downstream dependencies, and identify whether Phase 4 is complete or partially complete. Do not claim production repairs or deployment from synthetic fixtures.

## 8. Quality control and self-verification

- Trace every primary gap and the Phase 3 purchase/exact-debt dependencies to implementation, public callers, tests, and the actual completion status.
- Check receipt value, net funds, active/reversed applications, credit sources, cumulative refunds, and residual debt independently. A status or correct net balance alone does not prove allocation correctness.
- Verify immutable issued documents and original receipts survive settlement/reversal. Confirm no supplier cost, supplier payout, portal-only account, or operational shipping state changes through a customer payment side effect.
- Review all direct status, bulk, automatic cash, linked deletion, and ledger-reversal paths for bypasses. Documented deferrals remain open requirements, not evidence that every caller is correct.
- Check customer ownership, actor identity, method/currency precision, overapplication, missing evidence, invalid dates/targets, legacy ambiguities, and explicit errors. Avoid broad catches, fabricated defaults, unsafe casts, and silent invalid-action skips.
- Verify snapshots and returned amounts represent the committed transaction, not stale data read before settlement. Review missed updates after partial/full refunds and reopening valid residual obligations.
- Run targeted type/lint/Prisma/client/regression checks, inspect the final diff for scope and sensitive data, and rerun affected failures after corrections. Do not chase unrelated coverage or redesign unrelated interfaces.
- Verify report links, diagrams, test classifications, counts, and evidence. Mark unavailable environments as blocked; mocks and pre-existing audit logs cannot substitute for the required transaction-level proof.

## 9. Completion enforcement

Phase 4 is fully complete only when all mandatory applicable gates below are satisfied:

- [ ] Actual Phase 1-3 policy, schema, posting, and exact billing/debt prerequisites are verified; no core decision or prior implementation is invented.
- [ ] G02/G03/G04/G06 have connected implementation and passing acceptance evidence; G05/G07 customer-settlement dependencies are tested and their final status is explicit.
- [ ] Every confirmed receipt affects customer balance once; applications and unapplied funds conserve its net usable value, independently of non-cash credits.
- [ ] Partial, purchase, manual/system, multi-invoice, multi-shipment, deposit, and overpayment workflows have exact targets and truthful residuals.
- [ ] Existing credit applications do not create additional cash, and receipt method/currency/source identity are accurately retained without fake shipment or actor values.
- [ ] Invoice/charge/shipment financial states derive from reconciled obligations and applications without settling unrelated or disputed amounts or changing supplier/operational state.
- [ ] Cash refunds, price credits, unapplications, cancellations, and posting reversals have distinct validated effects, cumulative limits, and retained original/application history.
- [ ] Single, bulk, direct-status, linked delete/reverse, and affected automated/alternate callers use the shared financial commands or have explicit unmet dependencies preventing an overbroad completion claim.
- [ ] Receipt/application/refund/balance/state/audit writes are atomic locally; real external effects, if supported, use honest confirmation/failure semantics and durable identities.
- [ ] Sequential/economic replay, conflicting payloads, concurrent allocation/refund/reversal, and injected failures pass on isolated PostgreSQL without duplicate effects or overspending funds.
- [ ] Necessary migrations and dependent types/callers remain compatible; relevant regression, integration, concurrency, Prisma/client, lint, and type checks pass.
- [ ] All six capability deliverables and six top-level acceptance criteria have persistent, source-linked evidence rather than unused helpers or status-only guards.
- [ ] Documentation, verification outcomes, unresolved legacy exceptions, downstream consumer contracts, and phase/gap status are linked from the phase map.
- [ ] No fabricated historical cash/application, production data repair, unrelated refactor, unrequested deployment, or live money movement is included.

Continue until the authorized implementation and validation are complete. Correct failed requirements and verify the financial result rather than accepting the first plausible response. Finish independent work when blocked, but do not bypass an unconfirmed business decision or mandatory PostgreSQL acceptance check. If any required gate remains unmet, report **partially complete** with the exact remaining action. A new prompt, document, enum guard, mocked test, or deferred note does not establish that customer settlement is fixed.
