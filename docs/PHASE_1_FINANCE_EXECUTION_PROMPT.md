# Phase 1 execution prompt: Financial rules, schema, and reconciliation baseline

Execute Phase 1 of the JACXI Shipping finance remediation plan end to end. Investigate the current implementation, make the necessary Phase 1 changes, validate them, and deliver persistent, reviewable results. Do not stop after proposing a plan or generating another prompt.

## 1. Context

JACXI Shipping manages vehicle purchases, shipment services, operational expenses, customer billing, customer account balances, supplier/company payables, bank imports, portal finance, and operating expenses. These domains currently use overlapping records and inconsistent financial relationships.

Read the [financial investigation and phased plan](./FINANCE_INVOICING_LEDGER_MAP.md), especially sections 3, 7, 8, 10, and 11. Its findings were recorded against revision `27aa6e4`; recheck them against the current checkout before acting. Mocked source checks established several behavior mismatches, but neither production exposure nor database drift was measured. Do not treat those checks as PostgreSQL migration or live-accounting validation.

Phase 1 establishes the authoritative financial rules, documented field meanings, deployable schema, and measurable discrepancy baseline before transaction-processing behavior changes in later phases. Its primary gap groups are:

- **G18:** Schema, migration history, and historical financial backfill disagree.
- **G21:** Insurance value/premium and supplier/customer damage obligations have ambiguous meanings.
- **G24:** Vendor invoices, operating expenses, portal accounts, banking, and the general-ledger boundary are not consistently connected or defined.

Start with the [Prisma schema](../prisma/schema.prisma), [migration history](../prisma/migrations), [package scripts](../package.json), [accounting documentation](./ACCOUNTING_SYSTEM_DOCUMENTATION.md), [office-expense setup script](../scripts/create-office-expense-table.ts), and the source paths linked by the investigation. Examine existing helpers, validation, tests, and deployment conventions before adding equivalents.

The repository uses Next.js, TypeScript, Prisma, and PostgreSQL. The investigated environment was Windows and did not have the repository test dependencies installed. Verify current availability rather than assuming either condition still holds. Read project guidance and installed framework documentation before changing framework code.

## 2. Role

Act as a senior financial-systems engineer and PostgreSQL/Prisma migration specialist responsible for accounting consistency, data integrity, and a reliable upgrade path.

Distinguish observed implementation from intended policy, a customer receivable from a supplier payable, and an operational subledger from a general ledger. Explain monetary consequences plainly. Recommendations are not approved business decisions, and a status label is not proof that cash moved.

Own the work through implementation, targeted verification, documentation, and a precise handoff to Phase 2. Use source evidence and executable checks rather than assumptions or success-shaped fallbacks.

## 3. Objectives

1. Establish an authoritative accounting policy specification and source-linked decision register covering recognition, payments, refunds, settlements, sign conventions, and accounting boundaries.
2. Reconcile the intended Prisma schema with checked-in migration history using minimal, compatible changes.
3. Verify both a fresh migration-only setup and representative existing-database upgrades in isolated PostgreSQL databases.
4. Deliver an executable, read-only discrepancy inventory with deterministic, machine-readable results.
5. Document every relevant financial field, its ownership and relationships, and the data-integrity rules that later transaction-processing changes must enforce.
6. Update Phase 1's status only to the level supported by these results; leave later-phase defects open.
7. Resolve core accounting ambiguities through existing authoritative evidence or explicit business decisions. Record missing decisions as blockers, not as accepted assumptions.

## 4. Requirements and scope

### Financial decision register

For each topic, record: current behavior, intended invariant, evidence, recommended interpretation, decision status, decision authority, effective date/version, affected workflows, unresolved question if any, and the downstream phase that must enforce it. Use the statuses **confirmed**, **proposed**, or **deferred**. Identify the authority for a confirmed decision; never invent approval. Source code establishes implemented behavior, but does not by itself establish that a contradictory accounting policy is approved.

Cover at least:

| Topic | Required clarification |
| --- | --- |
| Revenue recognition | What service/event earns revenue, at what date and amount, and how are unearned deposits, pass-through vehicle purchases, discounts, credits, and cancellations treated? Distinguish earned revenue from invoicing and cash collection. |
| Cost recognition | When do supplier/operational and office costs become incurred expenses or liabilities? Distinguish supplier cost from customer selling price and incurred expense from payout. |
| Receivable recognition | Does customer debt arise at charge approval, a service milestone, or invoice issue? How are earlier postings linked without charging again? |
| Customer payments | What evidence confirms a receipt; how are partial, multi-invoice, purchase, deposit, and excess payments allocated; and how is unapplied credit represented without counting cash twice? |
| Refunds and reversals | Separate cash refunds, price credits, voids, and posting reversals. Define refundable limits, cumulative partial refunds, approval evidence, replay identity, and the effect on debt and existing applications. |
| Company settlements | Define payable recognition, payout evidence, partial settlement, monetary allocation, supplier advances/credits, reversal, and which party owes whom. A settled flag alone must not establish payment. |
| Vehicle purchase | Is purchase price part of customer invoice AR or a distinct pass-through account? How must purchase receipts reconcile to its documents? |
| Cash shipment mode | Does CASH mean payment method, declared collection, or verified receipt? Which evidence permits a paid state? |
| Insurance | Separate insured/vehicle value from insurance premium; specify which amount affects allocation and which is billable. |
| Damage | For each damage type, identify liable party, beneficiary, customer compensation, supplier recovery, and ledger direction. |
| Customer and company signs | Document actual debit/credit and balance conventions; do not apply customer semantics to supplier balances. |
| Currency precision and rounding | Define supported base/original currencies, money and FX precision, currency minor units, rounding mode and stage, negative adjustments, allocation remainders, and comparison tolerances. |
| Exchange-rate source and dates | Identify authoritative versus indicative rate sources, FX direction, effective/source timestamps, and the event date used for conversion: purchase, service, invoice issue, receipt, payout, or refund. Define missing/future/stale-rate handling and whether later rate differences are recognized separately. |
| Tax and billability | Identify required tax/milestone policy and evidence; do not infer jurisdictional tax rates or legal requirements from field names. |
| Bank ownership | Distinguish JACXI cash-account feeds from customer financial accounts; define what constitutes a business match. |
| Vendor documents | Clarify whether a vendor invoice is informational or creates a payable, and how duplicate expense posting is prevented. |
| Operating expenses | Define inclusion in operating profit, cash measures, and payable reporting, including unpaid/cancelled expense status. |
| Portal collections | Identify the creditor and whether a portal-only receipt has any authorized effect on JACXI customer debt. |
| General-ledger boundary | Decide whether the product remains operational AR/AP with accounting integration or owns full journal/accounting functionality. |

Core accounting rules include revenue/cost/receivable/payable recognition; customer payment, refund, reversal, and settlement semantics; signs; purchase, insurance, and damage meanings; currency precision and FX sources/conversion dates; and the bank/portal/accounting boundaries that determine whose obligation is recorded. All must be confirmed and mutually consistent before full Phase 1 sign-off. A proposed or deferred core rule is a blocker even if no Phase 1 code change depends on it yet.

Inspect first and continue independent work when policy is unresolved. Use existing authoritative decisions when available. Ask a focused business question when such evidence cannot resolve a required core rule; explain the alternatives and monetary consequences without treating a recommendation as approval. Preserve existing monetary behavior while a rule is unconfirmed. Full general-ledger implementation is not implicitly authorized by this phase.

### Financial field dictionary and data-integrity specification

Inventory all financially relevant models and fields, including amounts, prices, quantities, balances, currencies/rates, status fields, economic dates, source/reference IDs, allocation links, actors, and accounting-significant metadata flags. Cover shipments, operational expenses/damages, charges, invoice lines/documents, customer/company ledgers, payments/allocations, settlements, transfers, bank imports/reconciliation, portal accounts, and operating expenses.

For each field or explicitly enumerated group with identical semantics, document:

- Model/field or metadata path, current database/API type, and a source-linked definition.
- Unit, currency, precision, sign convention, null/default meaning, and valid range or state.
- Whether it is authoritative input, an immutable snapshot, an identifier, or a derived/cache value; include its derivation when relevant.
- Economic owner/debtor/creditor, authoritative writer, allowed mutators, and the transaction responsible for updating related records.
- Relations, uniqueness and lifecycle constraints, deletion/reversal behavior, and backward-compatibility implications.
- The integrity invariant and how it is enforced now or will be enforced in a named later phase.

Distinguish unknown, zero, not applicable, not yet billed, and not yet paid. A nullable source amount is not automatically zero, and a paid/settled status is not a substitute for an application record. Distinguish transaction date, issue date, due date, posting/creation time, settlement date, and FX effective date.

Produce a data-integrity matrix covering relational/source identity, amount and allocation conservation, invoice arithmetic, ownership and currency agreement, replay protection, lifecycle consistency, deterministic balances, and audit/reversal lineage. State the enforcing layer: database constraint, transaction command, validation, or reconciliation check. A documented invariant is not proof that a future phase already enforces it.

### Schema and migration requirements

- Recheck missing invoice enum values, operating-expense/recurring-expense/budget/transfer tables, their relations, indexes, defaults, and existing setup scripts against the current history.
- Compare schema metadata, migration SQL, and isolated database catalogs. Report expected versus actual objects, not only missing table names.
- Review relationship cardinality, nullability, uniqueness, foreign-key/delete actions, numeric representation, indexes supporting actual financial lookups, and transaction ownership across writers. Identify application-only guarantees and concurrent read/write risks without implementing later-phase transaction-processing changes here.
- Prefer additive migrations. Preserve applied migration checksums and existing records; do not drop/recreate populated financial tables, reset a shared database, or rewrite historical balances from status.
- Preserve and verify the existing partial unique index on non-null payment idempotency keys. Document intentional database-only constraints that Prisma cannot represent accurately; do not silently replace them with different semantics.
- Add source/allocation identity fields or links only when a concrete current workflow requires them and compatibility is demonstrated. Do not build speculative future posting engines or mandatory links that legacy records cannot satisfy.
- Inventory duplicates/orphans before adding constraints. If historical cleanup is required before enforcement, implement a compatible preparatory step and report the exact deferred constraint and prerequisite. Never delete or merge ambiguous records to make an index build.
- Inspect historical paid-amount backfill effects. Do not fabricate receipts or set paid amounts solely because an invoice says PAID. Prepare the reconciliation classification and repair specification for Phase 8.
- Handle PostgreSQL enum transaction restrictions, nullable legacy rows, application defaults, existing partial indexes, and script-created schema variants deliberately.

### Execution constraints

- Limit changes to Phase 1 and directly required compatibility fixes. Posting-engine, duplicate-billing, payment/refund, settlement, report, and UI redesigns belong to their later phases.
- Preserve unrelated worktree changes, existing behavior outside this phase, and sensitive configuration. Do not commit or deploy unless separately requested.
- Use existing packages, runners, helpers, and project patterns. Restore dependencies when a selected check fails because required tools are missing; do not add a new test framework just for this phase.
- Default to isolated synthetic fixtures. Existing environment variables are not evidence that a database is disposable or that a shared/production connection is appropriate for writes.
- Verify the exact database target before each migration/fixture operation. Clearly separate the read-only baseline connection from isolated writable migration-test connections. Never print connection secrets or upload financial data.
- Live baseline inspection, if authorized and available, must use a read-only connection/transaction. Without access, deliver the executable inventory and fixture results and label real-data counts **not measured**.
- Do not use schema push, forced reset, or migration-resolution shortcuts to claim migration replay succeeded.

## 5. Execution plan

### Step A - Inspect and establish the contract

1. Read the phase plan, current schema, relevant migration chain, setup scripts, financial helpers, route callers, and existing focused tests.
2. Confirm or correct G18/G21/G24 claims against current source. Record contradictions between documentation and executable behavior.
3. Produce the accounting policy specification, financial field dictionary, decision register, and a short boundary diagram showing operational facts, billing, customer AR, supplier AP, bank facts, office expenses, and portal-only accounts.
4. Map authoritative writers, transaction owners, financial relationships, and integrity requirements to their current enforcing layer and owning remediation phase.
5. Resolve core policy contradictions using authoritative evidence or explicit decisions. Define the smallest Phase 1 implementation scope and continue safe schema/baseline work while unanswered decisions remain visible blockers.

### Step B - Reconcile schema and history

1. Build an object-level drift matrix: object, schema expectation, migration evidence, setup-script evidence, isolated catalog result, consequence, and action.
2. Inspect early migrations as well as recent finance migrations. A new final migration cannot repair an earlier migration that prevents a fresh chain from reaching it.
3. Implement the minimal compatible migrations and necessary schema updates. Preserve financial data and existing uniqueness guarantees.
4. If legacy history genuinely prevents replay without a baseline strategy, document and test the precise strategy. Do not silently edit applied migrations, mark failed steps applied, or claim the original migration-only gate passed.
5. Separate safe structural corrections from historical monetary repair. Record the latter as Phase 8 work with evidence requirements.

### Step C - Implement the discrepancy inventory

Reuse or extend an existing reconciliation script if suitable; otherwise add the smallest maintainable runner/query set. Its default behavior must be read-only, including on repeat execution.

Cover these categories:

| Category | Checks |
| --- | --- |
| Economic sources | Duplicate non-null charge identities; overlapping operational-ledger/container allocations; duplicate active invoice representations. |
| Invoice arithmetic | Line sum, discount, tax, total, paid amount, remaining amount, and status inconsistencies, accounting for valid negative credit documents. |
| Customer applications | Paid invoices without attributable applications; over-applied or missing allocations; partial/unapplied receipts; purchase-document/payment mismatches. |
| Company settlement | Settled flags versus payout allocations; partial unpaid supplier charges; repeated references; company/shipment paid-state differences. |
| Relationships | Orphaned relational IDs, metadata/reference IDs, deleted sources, owner mismatches, and stale transfer-entry references. |
| Balances | Recomputed versus stored balances using allocation/removal exclusions, deterministic ordering, party scope, and currency policy. |
| Currency and rounding | Mixed-currency aggregation, absent/invalid FX evidence, unsupported currencies, fractional-cent discrepancies, and incompatible base/original amounts. |
| Historical upgrades | PAID status with zero paid amount or full remaining amount after legacy backfill; missing schema objects and script-created variants. |
| Boundaries | Unlinked vendor documents, portal-only versus main-account collections, and operating costs outside consolidated reports. Treat an intentional boundary as informational rather than automatically erroneous. |

Use separate rule identifiers and distinguish **confirmed structural inconsistency**, **reconciliation candidate**, and **informational boundary**. Similar descriptions/amounts alone do not prove two transactions are duplicates, and a missing receipt link does not prove that no payment occurred.

Return a stable summary and bounded sanitized samples. Each check result must identify: rule ID, related gap IDs, status, severity/classification, scope/currency, count, evidence identifiers, and a reason when unresolved or unsupported. Use explicit statuses such as **pass**, **findings**, **needs_decision**, **schema_gap**, and **error**. Missing tables, missing columns, or failed queries must not become zero findings or a pass.

Include a run ID, source revision, schema version/compatibility result, as-of timestamp, and measurement mode: synthetic fixture or authorized read-only database. Keep summary counts separate from sample limits. A fatal or incomplete execution must have a distinguishable failure result/exit status. Business findings should be distinguishable from runner failure.

### Step D - Verify on real isolated PostgreSQL

1. Fresh setup: apply the checked-in migration path to an empty isolated database, then inspect schema equivalence, enums, indexes, relations, and client compatibility.
2. Upgrade: populate a representative predecessor schema with synthetic legacy finance data and apply the upgrade path. Verify retention of records, monetary values, documents, and existing constraints.
3. Partial/script-created variant: verify supported pre-existing objects and classify incompatible drift explicitly; do not broadly swallow migration errors.
4. Repeat deployment: verify the normal migration runner applies nothing twice and does not duplicate objects or data. Individual migration SQL need not be independently rerunnable if the repository runner handles execution history.
5. Run baseline fixtures with known expected findings and negative controls. Verify repeat-run stability, bounded sampling, missing-schema handling, and read-only behavior.
6. Generate/validate the Prisma client and run the smallest relevant tests and type checks. Inspect package scripts before selecting commands; appending a path to a full-suite command does not necessarily narrow it.

### Step E - Document and hand off

Persist all five required deliverables, fixture evidence, remaining exceptions, and Phase 2 prerequisites. Check for contradictions across policies, field meanings, schema, and baseline classifications. Update the existing map to link the results and state Phase 1's actual completion status. Keep unresolved core decisions as sign-off blockers and later-phase defects visible.

## 6. Depth, edge cases, and important considerations

Include focused fixtures for:

- Existing PAID invoices without recorded payment applications; unpaid invoices that legitimately have deposits or partial receipts.
- Purchase-and-shipping versus shipping-only shipments; CASH labels without receipt evidence; reassigned customers and old ownership references.
- Insured value that differs from premium; JACXI compensation versus supplier liability; proposed policies that are not yet confirmed.
- Void/cancelled/refunded documents; supplements; negative credit-note lines/totals; cumulative partial refunds and reversed applications.
- One receipt allocated across multiple shipments/invoices, unapplied overpayment, and invoice allocations distinct from allocation-only ledger credits.
- Removed bank imports, multiple provider representations of one bank event, and bank facts belonging to a different account owner than the business debtor.
- Repeated non-null economic source IDs versus legitimate multiple manual charges with null source IDs; metadata links versus real foreign keys.
- Transfers and settlements whose linked entries are absent or partially represented; supplier cost different from customer selling price.
- Missing rates, rate-direction/precision differences, sub-cent amounts, different currencies, invalid numeric values, and rounding remainder allocation.
- Equal transaction timestamps, historical backdated entries, missing legacy metadata, optional relations, partially applied schema changes, and records made by one-off scripts.

A Phase 1 fixture may demonstrate an unresolved later-phase defect; label it as a baseline expectation rather than treating the financial behavior as correct. Do not add tests that merely assert constants or mirror implementation details.

## 7. Required output format

Deliver all five content areas below. They may be clearly separated sections in one Phase 1 engineering report rather than five unnecessary documents; executable migrations, queries, and tests remain in their appropriate repository locations.

1. **Accounting policy specification:** Confirmed financial rules, source-linked field dictionary, decision register with authority/effective dates, and a boundary diagram. Record proposals, non-core deferrals, and unresolved core blockers separately.
2. **Database schema assessment:** Object-level drift and relationship/constraint/index review, authoritative writers and transaction ownership, legacy/script-created variants, and evidence of expected versus actual definitions.
3. **Migration remediation plan and implementation evidence:** Ordered structural changes, compatibility and data-preservation requirements, required constraints, actual additive migrations/schema corrections, and fresh/upgrade/repeat-deployment results. A plan alone does not satisfy the migration completion gate.
4. **Financial discrepancy baseline:** Executable read-only inventory, documented rules/result contract, categorized orphaned/duplicate/incomplete/inconsistent records, bounded sanitized samples, and machine-readable fixture or authorized real-data results. Identify unmeasured real-data scope explicitly rather than presenting fixture counts as actual exposure.
5. **Data-integrity requirements:** Financial invariants, enforcing layers, validation coverage, unresolved exceptions, and exact Phase 2/later-phase dependencies.

Include focused automated tests and sanitized validation evidence. Record exact commands, assumptions, expected/actual outcomes, and PostgreSQL versus mock execution; keep transient logs out of the repository. Link these results from the phase map and update status accurately. Do not mark later-phase gaps fixed because their policies or invariants are now documented.

Use these tables in the report:

- **Decisions:** Topic | Current behavior | Intended rule | Core/non-core | Confirmed/proposed/deferred | Authority/effective date | Evidence/consequence | Dependency.
- **Fields:** Model/field or metadata path | Meaning/unit/currency/sign | Precision/null/default | Authoritative or derived | Owner/writer/transaction | Invariant/evidence.
- **Schema drift:** Object | Intended definition | History/catalog evidence | Risk | Action | Validation status.
- **Baseline findings:** Rule | Gap IDs | Classification | Scope/currency | Count or not measured | Sanitized evidence | Follow-up.
- **Integrity requirements:** Invariant | Related fields/relationships | Current enforcing layer | Required change/owning phase | Verification.
- **Validation:** Requirement | Test/command | Fixture/database mode | Expected | Actual | Pass/fail/blocked.
- **Completion:** Criterion | Evidence | Status | Remaining action.

The final response must state the verified outcome first, link changed deliverables, summarize checks and actual results, list unresolved decisions or blockers, and identify Phase 2 prerequisites. Clearly distinguish work implemented from work proposed or deferred.

## 8. Quality control

- Map every Phase 1 requirement to a deliverable and validation result. Recheck all three primary gaps and the policy/baseline dependencies they expose.
- Check that the field inventory covers every relevant financial model, relation, and accounting-significant metadata path; unresolved meanings must remain explicit and cannot pass the field-definition gate.
- Verify core rules are confirmed, mutually consistent, and versioned: revenue versus cash, cost versus payout, price credit versus refund, and insured value versus premium must not be conflated. No core ambiguity may be waived merely by assigning it to a later phase.
- Verify migrations against actual PostgreSQL, not only Prisma formatting or generated-client success. Check semantic equivalence for intentional custom constraints.
- Confirm no historical receipt, refund, supplier payment, issued amount, or approval was invented to satisfy a reconciliation equation.
- Verify legacy data remains intact, new compatibility behavior is explicit, and failed/unsupported checks surface errors.
- Confirm the inventory performs no database writes, provides stable classifications/counts on unchanged fixtures, and does not silently truncate counts to sample size.
- Check related call sites/types after schema changes; run focused tests/type checks and inspect the final diff for unintended changes or sensitive data.
- Validate report links, decision states, diagrams, gap coverage, and consistency between completion claims and recorded evidence.

## 9. Completion criteria

Do not call Phase 1 fully complete until:

- [ ] Current-source evidence for G18, G21, and G24 has been verified or corrected.
- [ ] Every relevant financial field has a documented meaning, unit/currency/sign, precision, null/default semantics, ownership, authoritative writer, and integrity rule.
- [ ] All core accounting rules are confirmed with authority/effective evidence and have no unresolved ambiguity or contradiction. Proposed/deferred core rules block full completion.
- [ ] Non-core proposals/deferrals identify their exact dependency and do not silently change monetary behavior or expand accounting scope.
- [ ] Necessary Phase 1 schema/history corrections are implemented compatibly, with unresolved structural prerequisites explicitly recorded.
- [ ] Fresh migration-only setup and representative upgrade validation pass on isolated PostgreSQL; existing data and payment-key protections remain intact.
- [ ] The baseline inventory is executable, read-only, deterministic on fixtures, machine-readable, and covers every required category.
- [ ] Orphaned, duplicated, incomplete, and inconsistent records are measurable and categorized with explicit scope, evidence, and uncertainty; unavailable real-data counts are labeled not measured.
- [ ] Known-positive, clean-control, missing-schema, and read-only fixture checks pass with the expected classifications/counts.
- [ ] Targeted Prisma/client/type/test checks pass for affected changes, and the final diff is within scope.
- [ ] Evidence, decisions, limitations, and Phase 2 handoff are persisted and linked from the phase map.
- [ ] All five deliverables are present: accounting policy specification, schema assessment, migration remediation plan/evidence, discrepancy baseline, and data-integrity requirements.
- [ ] Production measurements, repairs, migrations, and deployment have not been implied or claimed when they were not performed.

Only non-core policy details may remain deferred at full Phase 1 sign-off, and only when no implemented change depends on guessing their answers and their downstream dependency is clear. An unresolved core rule, undefined relevant financial field, missing required migration/test environment, or failed acceptance gate cannot be converted into a pass. Continue all independent work, report the exact blocker and remaining action, and label the phase **partially complete** while any mandatory policy, documentation, or executable gate remains unmet.
