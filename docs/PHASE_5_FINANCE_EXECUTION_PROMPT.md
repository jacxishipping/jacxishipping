# Phase 5 execution prompt: Company payables, payout allocation, and supplier settlement

Execute Phase 5 of the JACXI Shipping financial remediation plan end to end. Implement supplier payable and payout-allocation integrity, connect current settlement callers and financial views, verify the monetary outcomes, and deliver persistent, reviewable results. Do not stop at a proposal, a boolean settled flag, unused helpers, or another prompt.

## 1. Context, purpose, and prerequisites

JACXI Shipping records customer purchases/shipping charges and the independent costs owed to dispatch, shipping, and transit companies. A Company ledger is a counterparty subledger, not automatically JACXI's general ledger. Supplier charges, customer selling prices, supplier payments, customer receipts, non-cash adjustments, and bank facts must retain separate meanings.

The overall remediation project must give each economic event stable identity, preserve original financial history, conserve allocations, and make account balances and financial states agree with the underlying obligations. This phase implements company/supplier settlement. Customer receipts/refunds belong to Phase 4; bank matching and consolidated reporting to Phase 6; broader interface/automation parity to Phase 7; historical repair to Phase 8.

Read the [financial investigation and phase map](./FINANCE_INVOICING_LEDGER_MAP.md). Initial findings were recorded against revision `27aa6e4`; verify current source and schema before changing them. The primary gap is **G12**: payout amount is not conserved against selected supplier obligations, partial payouts can fully mark payables settled, and shipment company-payment status uses different evidence from company settlement history.

Previously reproduced source behavior with mocked adapters included a $10 payout marking a $100 supplier charge settled, and a full settlement debit remaining invisible to shipment company-payment status. These are source-level findings, not production transaction counts or real PostgreSQL verification.

Verify actual prerequisite implementations and evidence:

1. **Phase 1:** Confirmed cost/payable recognition, company signs, currency/FX, supplier credit/advance/damage rules, vendor-document accounting boundary, field meanings, and migration coverage. Proposed/deferred core decisions cannot authorize monetary behavior.
2. **Phase 2:** Implemented atomic posting, economic/request identity, authoritative balance projection, money/FX snapshots, reversal linkage, posting-state validation, and mandatory financial audit.
3. **Phase 3:** Independent supplier costs and counterparties, canonical operational-source/allocation identity, protected issued facts, and source-linked adjustment rules.

The [Phase 1 prompt](./PHASE_1_FINANCE_EXECUTION_PROMPT.md), [Phase 2 prompt](./PHASE_2_FINANCE_EXECUTION_PROMPT.md), and [Phase 3 prompt](./PHASE_3_FINANCE_EXECUTION_PROMPT.md) are specifications, not proof those phases ran. Phase 5 can proceed independently of Phase 4 once Phase 3 prerequisites are verified; do not unnecessarily require customer-settlement completion. Coordinate any shared model/command changes without merging customer and supplier obligations.

The investigated stack is Next.js, TypeScript, Prisma, and PostgreSQL with Windows command/path conventions. Follow current repository guidance, installed framework documentation, existing package/test scripts, and patterns. Preserve unrelated changes and do not claim completion while a mandatory prerequisite or database check is blocked.

## 2. Expert role and responsibilities

Act as a senior financial-platform engineer specializing in accounts payable, supplier advances/credits, payout allocation, counterparty reconciliation, FX settlement, PostgreSQL concurrency, and typed API/service integration.

Own the complete supplier obligation -> payout/credit application -> remaining payable -> company/shipment status flow. Preserve supplier liability independently of customer selling price or payment. Distinguish money paid from an instruction to pay, a supplier credit note from a cash return, and a transfer/setoff from a bank payout.

Use approved policies and source evidence. Preserve originals and provenance, validate exact parties/amounts/currencies, and fix financial relationships rather than hiding residual payables in the UI. Do not fabricate payouts or historical allocations to make old settled flags agree.

## 3. Objectives, scope, and source map

**Objective:** Every supplier payout has a stable identity and a conserved, amount-level allocation to its exact payable obligations; partial balances remain visible, reversals preserve history, and company ledger, settlement history, statements, and shipment company-payment state agree.

| Gap or dependency | Required outcome | Scope boundary |
| --- | --- | --- |
| G12 | Replace settled booleans as financial authority with payout/application facts and remaining amounts; protect partial, repeated, and concurrent settlements. | Primary Phase 5 closure requires end-to-end settlement and status evidence. |
| G11 supplier-cost dependency | Preserve independently agreed supplier amount and company while applying or reversing settlement. | Do not derive supplier cost from customer invoice lines or redesign billing already owned by Phase 3. |
| G13/G15/G17/G23 foundation dependencies | Reuse verified FX, balance, atomic identity, reversal, and audit contracts. | A Phase 5 adapter must not create a parallel balance or idempotency implementation. |
| G21 damage dependency | Apply the confirmed direction and beneficiary of supplier liability, supplier recovery, and customer compensation. | Do not infer who owes whom solely from COMPANY_PAYS or a description keyword. |
| G24 vendor/accounting boundary | Link vendor documents and operational costs according to the confirmed payable-recognition policy. | Do not turn every uploaded document into a second payable or implement a full general ledger implicitly. |

### Existing components to inspect

| Area | Starting points |
| --- | --- |
| Schema and migration compatibility | [Schema](../prisma/schema.prisma), [migration history](../prisma/migrations) |
| Settlement API and UI | [Settlement route](../src/app/api/finance/companies/[id]/settlements/route.ts), [carrier settlement modal](../src/components/finance/CarrierSettlementModal.tsx), [company finance detail](../src/app/dashboard/finance/companies/[id]/page.tsx) |
| Company entries and mutations | [Company ledger route](../src/app/api/finance/companies/[id]/ledger/route.ts), [entry mutation](../src/app/api/finance/companies/ledger/[entryId]/route.ts), [company reports](../src/app/api/finance/companies/[id]/reports/route.ts) |
| Balances, status, and statements | [Company balance helper](../src/lib/company-ledger.ts), [company-payment status helper](../src/lib/company-payment-status.ts), [carrier statement printing](../src/lib/carrier-soa-print.ts) |
| Shipment company-payment callers | [Shipment detail API](../src/app/api/shipments/[id]/route.ts), [shipment company-ledger tab](../src/components/shipments/ShipmentCompanyLedgerTab.tsx), [company/customer linking helper](../src/lib/company-ledger-links.ts) |
| Operational source costs | [Shipment expense API](../src/app/api/ledger/expense/route.ts), [dispatch expenses](../src/app/api/dispatches/[id]/expenses/route.ts), [container expenses](../src/app/api/containers/[id]/expenses/route.ts), [transit expenses](../src/app/api/transits/[id]/expenses/route.ts), [container damage](../src/app/api/containers/[id]/damages/route.ts) |
| Vendor documents and transfers | [Container invoice API](../src/app/api/containers/[id]/invoices/route.ts), [ledger transfers](../src/lib/ledger-transfer.ts), [transfer API](../src/app/api/finance/transfers/route.ts) |
| Banking/other callers to classify | [Company CSV import](../src/app/api/finance/companies/[id]/ledger/import-bank-csv/route.ts), [mobile finance adapter](../mobile/src/api/finance.ts), [MCP provider](../mcps/jacxishipping/src/data-provider.ts) |
| Tests and tooling | [Carrier settlement test](../src/app/api/finance/carrier-settlement.test.ts), [financial helper tests](../src/lib/financial-gaps-resolution.test.ts), [transfer tests](../src/lib/ledger-transfer.test.ts), [package scripts](../package.json) |

Inspect actual callers and identity/ownership contracts before changing semantics. The current carrier settlement test only checks exported handler types; it is not proof of payable allocation correctness. Do not assume a live payout provider, scheduler, or supplier-bill workflow exists solely because a UI or field name suggests one.

## 4. Detailed requirements and constraints

### A. Payable, payout, credit, and account contract

- Define supplier obligation identity, recognition date, company/currency, original/base amount, source/revision, shipment-share attribution, due date if applicable, and audit actor. Preserve the independent cost agreed with that supplier.
- Under the investigated stored sign convention, company CREDIT decreases balance and normally increases payable; a confirmed payout DEBIT increases balance and reduces net payable. Preserve the approved Phase 1 interpretation and document its difference from customer signs.
- Classify economic entry kind as well as direction. Not every CREDIT is a new supplier cost and not every DEBIT is cash paid. Transfers, non-cash credits, damage recovery, supplier returns, and reversing entries must not be misclassified by type alone.
- Define gross incurred liability, approved cost adjustments, confirmed cash paid, non-cash settlement, active payout applications, unapplied advances, outstanding payable, net counterparty position, and reversed/returned amounts. Do not use one settled flag or stored balance as a substitute for those distinct quantities.
- For each payout, net confirmed usable value after identified returns/reversals must equal its net active payable applications plus unapplied advance value, in compatible monetary units. Avoid counting an applied advance again as new cash.
- For each payable, original recognized liability plus signed approved adjustments less valid payout/credit applications must reconcile to its residual obligation. Explain any FX carrying-value/settlement difference separately rather than altering original cost to force equality.
- Distinguish gross open payable and unapplied supplier advance from the net account position. For example, an unapplied $100 advance and a separate $100 payable may net to zero on the account while the payable is still unapplied; neither should disappear without an explicit application.
- Reuse Phase 2/3 storage and contracts where sufficient. Add only justified compatible obligation/payout/application/reversal relations and constraints. Metadata can retain provenance but must not be the only authority for monetary allocation or concurrent limits.

### B. Supplier-cost recognition and provenance

- Connect the payable to its actual dispatch company, shipping company, transit-event company, or authorized vendor source. Current shipment/container assignment is not proof of the historical supplier for an already incurred cost.
- Preserve separate customer selling price, supplier cost, and any customer/supplier adjustment. A customer-price edit must not change an independently agreed supplier charge or payout amount.
- Vendor/container invoices may be informational or payable-recognition documents according to Phase 1. If an expense already posted the cost, linking its vendor invoice must not post the same liability again. An unmatched vendor-name string cannot silently select a company.
- Operational source updates after settlement must preserve posted history and use identified adjustment/reversal rules. Do not delete/recreate settled cost entries and strand payout applications.
- Shared dispatch/container/transit supplier costs need deterministic, source-backed shipment shares when shipment-level payment status is reported. Freeze the recognized allocation basis; do not charge or pay the whole shared cost independently on every shipment.
- If a legitimate supplier cost cannot yet be attributed to a shipment, preserve it at company/source scope and label the unassigned portion. Do not assign it to a convenient current shipment or hide it from company payable totals.
- Apply confirmed damage-recovery and supplier credit-note policy. A supplier recovery reducing what JACXI owes is not an additional supplier cost; a customer compensation credit is not proof a supplier paid cash to JACXI.

### C. Payout capture and confirmation

- Give each payout a durable economic identity separate from request replay keys, free-form bank/reference text, or a timestamp-generated UI label. Store company, true actor, method/reference, effective date, currency/FX facts, confirmation evidence, and original posting links.
- Define draft/requested, pending, confirmed, failed, cancelled, and reversed semantics only where the supported workflow requires them. A planned/future or failed instruction must not count as confirmed cash paid or settle supplier liability.
- A local manual payout recording must be an explicit attestation/evidence-backed command under the approved policy. Marking payables settled is not evidence that cash moved. Preserve accurate existing methods without silent relabeling.
- Validate the relationship between base amount, payout currency, captured rate, and payout amount under Phase 2 direction/precision rules. At 3.6725 AED/USD, a USD 100 payout corresponds to AED 367.25; reject inconsistent supplied values instead of trusting all three independently.
- Capture rate source/effective date and original/base settlement facts. Do not let a missing rate or database failure silently substitute 1.0 or an indicative default for posting. Estimates may be displayed as estimates without settling anything.
- Keep bank/payment fees separate from the supplier amount and cost policy. A USD 102 bank outflow comprising USD 100 supplier payment and USD 2 fee must not settle USD 102 of supplier debt unless the supplier genuinely received that value.
- If an existing integration sends money externally, retain durable submission/confirmation identity and truthful pending/failure outcomes. A database rollback cannot recall an already executed bank payout. Use local/synthetic/provider fixtures by default; this prompt does not authorize live money transfer.

### D. Amount-level allocation, partial settlement, and advances

- Allocate a payout or identified existing supplier credit/advance to explicit eligible payable IDs and amounts for the same authorized counterparty and compatible currency. Validate every requested target; do not silently skip foreign, missing, duplicate, reversed, fully settled, held, or stale records.
- A USD 10 allocation against a USD 100 payable leaves USD 90 open. Preserve the partial item in lists and statement detail; only zero residual under the approved money tolerance may be classified fully settled.
- Distinguish a payout amount from selected payable totals. The caller may request a partial payout; the server must conserve the requested usable amount rather than fully closing every selected credit entry.
- Define deterministic allocation order and explicit per-target amount behavior. Preserve order in request identity where it affects distribution. Use the shared minor-unit-conserving allocator for any approved proportional split.
- A payout covering several source costs/shipments has one funds budget. Company-level and shipment-level application records are projections of that allocation, not independent copies of the money.
- Apply existing advances/credits through their source identities without another payout DEBIT. Keep excess payout as a visible unapplied supplier advance only where policy permits it; otherwise reject before posting. Never silently discard excess or manufacture another payable.
- Define explicit settleAllPending semantics: eligible residual amounts, as-of cutoff/version, currency scope, selection order, and conflict behavior. Revalidate transactionally; new costs appearing after preview must not silently expand a payout or be marked paid without allocation.
- Prevent application beyond both payout/credit remaining capacity and payable residual within the transaction. Reallocation/unapplication must preserve original payout and allocation history and restore capacities correctly.
- Do not treat transfer/setoff or arbitrary manual company DEBIT with shipment metadata as a confirmed cash payout. Use an approved non-cash settlement command with exact source/applications when applicable, keeping cash-paid and otherwise-settled figures separate.

### E. Atomic state, balances, and shipment payment status

- Commit payout/credit identity, exact applications, required ledger effects, remaining capacities, company balance projection, affected company/shipment financial state, and mandatory audit as one supported local transaction.
- Derive company payable state from the same application facts used by unsettled lists, settlement history, and statements. Legacy metadata.settled, isSettlement, and isCompanyPayment flags may serve compatibility/provenance needs but cannot independently override the authoritative amounts.
- Replace the mismatch in which settlement payouts are excluded from shipment company-payment status. Resolve exact payout -> payable -> source/shipment-share attribution; do not simply mark a payout with every shipment ID or count a whole company DEBIT for each shipment.
- Scope shipment paid-to-company calculations by counterparty/source, including separate dispatch, shipping, and transit liabilities. Payment to company A cannot mark company B's charge paid or settle unrelated shipments sharing a container.
- Preserve review/dispute, cash confirmation, accounting settlement, and operational getpass/release as distinct states. No customer PAID status or printed statement alone establishes supplier settlement or authorizes physical release.
- Keep authoritative total ordering and sign/currency policy from Phase 2. Return committed balances and residuals, not pre-recalculation rows with stale balance=0 or client-selected totals.
- Preserve incurred supplier cost and customer pricing when paying an obligation. For a USD 100 customer fare and USD 60 supplier cost, accrued gross margin remains USD 40 before and after payout; expose the correct source facts for Phase 6 rather than rewriting the P&L project here. Separately recognized bank fees or FX effects follow their own policy.

### F. Reversals, supplier credits, and cash returns

- Preserve original payable, payout, applications, dates, actor, FX evidence, and audit lineage. Implement cancellation of an unposted instruction separately from reversal of a posted financial operation.
- A valid reversal of an applied payout must reverse/unapply its exact value and reopen the corresponding supplier obligation where the liability remains valid. Repeating the reversal cannot create another inverse posting set.
- A supplier credit note reducing liability, a supplier cash return of an advance, and a reversal of erroneous payout recording have distinct evidence and signed effects. Do not post another supplier charge simply because an original entry was CREDIT, or erase valid debt when cash is returned.
- Partially reverse or reallocate only where defined by policy, conserving remaining payout/credit capacity and payable amount. A supplier returning an unapplied advance must not reopen an unrelated already paid charge.
- Do not delete or edit a posted ledger entry that has settlement applications. Adapt existing edit/delete/cancel APIs to the supported adjustment/reversal command and update immediate callers with explicit outcomes; disabling all mutations without a usable correction path is insufficient.
- Remove description/category keyword inference as authority for entry direction in changed settlement/reversal paths. Text containing expense, damage, or shipping fare must not convert a legitimate payout reversal or cost credit into the wrong financial event.
- A later expense decrease below previously applied payout must produce the supported supplier-credit/unapplication/return exception, not a clamp hiding excess funds. Preserve independently authorized cost changes and cash evidence.
- Failed or returned external payouts must reflect actual external state and approved restoration rules. Do not mark them successfully reversed based only on a local flag, and do not initiate a real recall/refund while testing.

### G. Caller, statement, and integration consistency

- Connect the company settlement API, manual shipment company-payment action, company ledger mutation, and actual supported alternate/MCP/mobile/automated writers to the same applicable payout/application contract. Inventory unused/nonexistent paths honestly; do not create new integrations merely to fill a checklist.
- Preserve API shapes when valid and update directly dependent UI/types/validation when allocation details are added. The carrier modal must offer truthful partial/remaining amounts and submit durable request identity instead of relying on a fresh timestamp reference as duplication protection.
- Produce statements from committed server facts, including original charge, adjustments, applied amount, remaining amount, actual payout details, and unapplied advances. A print action after settlement must not reuse stale pre-submit selections and present a partial payout as full settlement.
- Keep company account opening/period movement/closing balance distinct from selected-item totals and gross unpaid obligations. As-of/history statements must not infer old paid state solely from current settled flags.
- Provide stable payout/application IDs and source facts for Phase 6 bank matching. Importing a bank row later must be able to match an existing payout without recording it again; actual bank staging/matching implementation remains Phase 6.
- For bulk/multi-company operations if already supported, define all-or-nothing or per-company/item transaction results, conserved funds scope, child identities, and resumable retry behavior. Do not let every item consume the same full payout or hide committed items behind a generic failure.
- Authenticate, authorize, and validate before exposing replay results or mutating counterparty obligations. Require true actor, company/source scope, valid dates/methods/amounts/FX, and exact target ownership; fail invalid requested actions explicitly.

### H. Retry, concurrency, compatibility, and scope controls

- Reuse Phase 2 economic and request identity, payload conflict, transaction, lock/version, bounded retry, and audit mechanisms. Same event via a different replay key or caller must not create another payout/application; equal descriptions/amounts from distinct legitimate payouts must remain distinct.
- Replays return original committed IDs and compatible financial results after current authorization, even when the original payout fully settled the target. A current no-outstanding-balance check cannot reject an otherwise valid replay before identity resolution.
- Protect simultaneous payouts on one payable, applications of one advance, reversal-versus-payment, and source-cost changes against overspending or stale settlement. Use consistent account/obligation lock order and recover from conflicts outside an aborted PostgreSQL transaction.
- Keep original financial records and mandatory audit. External notifications occur after commit; notification/print failure must not fabricate, duplicate, or undo a financial posting.
- Make only justified additive schema/constraint changes, preserving migration history and existing data. Classify ambiguous legacy settled flags and JSON-only references for Phase 8; do not reconstruct cash or merge payouts from similar text alone.
- Restore existing dependencies when a selected validation fails for missing tools. Use focused existing runners and repository patterns; keep types safe and avoid broad catches, silent rate defaults, speculative frameworks, or unrelated UI refactors.
- Use isolated synthetic PostgreSQL targets for writes/migrations, verify their identity, and preserve shared environment resources. No schema push/reset or production data repair to satisfy tests. Keep credentials, bank data, and personal information out of deliverables and third-party systems.
- Do not commit, deploy, initiate live payouts/returns, or run historical production repairs unless separately requested. Clean up only explicitly created task-owned temporary resources.

## 5. Execution framework

### Step A - Verify prerequisites and reproduce the supplier mismatch

1. Read actual Phase 1-3 evidence, current schema/migrations, financial helpers, route callers, UI payloads, statement calculations, and tests.
2. Trace dispatch/container/transit/shipment/vendor cost recognition, manual company entries, payout recording, JSON settlement flags, transfers, and shipment company-payment aggregation.
3. Reproduce USD 10 settling USD 100, settled-item reselection, payout omission from shipment status, independent supplier-cost preservation, and stale statement data using synthetic fixtures.
4. Identify confirmed policy versus legacy ambiguity, shared source allocation gaps, and exact prerequisites. Continue independent work without inventing supplier liabilities, bank evidence, or completion of earlier phases.

### Step B - Define the payable and payout contract

1. Define canonical payable/source/shipment-share identity, payout/credit/advance identity, signed monetary facts, amount-level applications, residuals, and reversal lineage.
2. Specify confirmed payout versus instruction states, FX/fee rules, all-pending selection/version semantics, and cash versus non-cash settlement.
3. Define compatible schema/command/API changes and enforce necessary uniqueness, ownership, capacity, and state checks. Preserve existing facts and explicitly classify ambiguous historical relations.
4. Verify new migrations on isolated fresh and upgrade fixtures; preserve existing integrity constraints and Phase 2/3 contracts.

### Step C - Implement connected partial/full settlement

1. Connect exact supplier obligations to recognized independent costs and original counterparties; add source/shipment shares where required by the payment view.
2. Implement confirmed payout capture, precise per-payable allocation, unapplied advances, advance/credit use, and approved non-cash setoff without duplicate money movement.
3. Replace boolean-only settlement and contradictory shipment payment calculations with one amount-based projection and atomic company balance/audit updates.
4. Adapt immediate API/UI/types and server response facts; keep independent supplier/customer and operational state untouched.

### Step D - Implement correction and failure behavior

1. Implement payout/application reversal, supplier credit/return handling, source-cost corrections, and safe edits through Phase 2 history-preserving commands.
2. Connect manual/alternate ledger/payment callers and remove settlement bypasses or wrong keyword-based direction coercion in affected paths.
3. Implement stable replay/conflict behavior and explicit partial results if multi-company operations exist. Keep actual provider confirmation boundaries truthful without live money movement.
4. Update settlement history and carrier statement data to use committed allocations, residuals, and actual FX/payout evidence.

### Step E - Verify, review, and hand off

1. Run focused unit and public route/service tests for amount, sign, classification, scope, and lifecycle behavior.
2. Run controlled real PostgreSQL concurrent payout/advance/reversal tests, failure injection, and migration compatibility checks.
3. Reconcile company ledger, gross open payable, unapplied advance, payout history, per-shipment supplier status, and statement data on the same fixtures. Check unrelated supplier/customer/portal facts remain unchanged.
4. Run relevant Prisma/client, lint, type, and existing regressions; fix caused issues and rerun the affected outcomes.
5. Persist actual contracts, implementation/validation coverage, legacy exceptions, and Phase 6/7 handoff; update G12/phase status only when required evidence passes.

## 6. Quality assurance and measurable acceptance tests

Use existing runners and synthetic fixtures. Record exact expected/actual monetary values, identities, row counts, statuses, and failure outcomes. PostgreSQL tests must establish rollback, uniqueness, concurrency, and state protection; mocks can supplement but cannot replace that evidence.

| ID | Scenario | Required result |
| --- | --- | --- |
| P5-01 | USD 100 supplier payable; confirmed USD 10 payout/application | USD 90 remains open; stored company balance -90 under the approved convention; partial item remains visible. |
| P5-02 | Later USD 90 payout settles the residual | Exactly USD 100 total applied; zero residual; no duplicate cost or prior payout. |
| P5-03 | Reselect a fully paid payable or repeat an all-pending request | Valid replay returns original identity; a new unsupported allocation rejects/no-ops explicitly without paying it again. |
| P5-04 | One payout covers several costs/shipments | Active applications sum to the usable payout; shipment shares reconcile without each receiving the full company amount. |
| P5-05 | One payable is settled by several partial payouts | Cumulative net applications and residual are exact; history preserves every source payment. |
| P5-06 | Payout amount exceeds selected residuals | Approved excess remains identified advance or request rejects atomically; no discarded funds or invented payable. |
| P5-07 | Apply a pre-existing advance to a later payable | No second payout DEBIT/cash outflow; capacity and liability application reconcile. |
| P5-08 | Unapplied USD 100 advance and separate USD 100 payable | Net position may be zero while gross obligation/advance remain visible; explicit application resolves them without new cash. |
| P5-09 | New payable arrives or amount changes after all-pending preview | Version/cutoff revalidation yields documented selection/conflict; no silent payout expansion or blanket settlement. |
| P5-10 | Same shipment has different dispatch/shipping/transit suppliers | Payment applies only to the identified counterparty/source shares; other supplier obligations remain unchanged. |
| P5-11 | Shared container cost and shipment moves after recognition | Frozen source shares and historical supplier preserved; no duplicated whole cost on each shipment or reassigned old liability. |
| P5-12 | Customer price USD 150, supplier cost USD 100; pay/edit customer side | Supplier cost/company remain USD 100/original supplier unless separately authorized; no customer receipt/state change. |
| P5-13 | Vendor document linked to an operational expense already recognized | One payable, exact document/source linkage, no duplicate liability from document attachment. |
| P5-14 | Confirmed supplier credit note or damage recovery | Correct approved reduction/adjustment and lineage; no new supplier charge inferred from a label; cash paid shown separately. |
| P5-15 | USD 100 base payout at 3.6725 AED/USD | AED 367.25 original payout with adequate rate precision and provenance; allocation values reconcile to the payable contract. |
| P5-16 | Inconsistent base/rate/payout inputs; invalid or missing FX | Explicit failure before financial commit; no silent 1.0/default rate, mixed-currency sum, or arbitrary tolerance write-off. |
| P5-17 | Different payable recognition and payout dates/rates | Original cost/FX snapshot preserved; approved settlement difference explicit; principal payout does not rewrite accrued cost. |
| P5-18 | USD 102 bank outflow consists of USD 100 supplier payment plus USD 2 fee | Supplier applications settle USD 100 only; fee is separately classified under policy. |
| P5-19 | Pending/failed/future payout instruction | No confirmed paid amount, payout application, or falsely settled payable before supported confirmation/effective event. |
| P5-20 | Full settlement recorded through settlement API versus manual shipment payment action | Same obligation/application facts and paid-to-company state; no isSettlement versus isCompanyPayment discrepancy. |
| P5-21 | Non-cash transfer/setoff or arbitrary manual DEBIT with shipment metadata | Correct event classification; not automatically counted as cash payout or allocation to every shipment. |
| P5-22 | Reverse a USD 10 application/payout against valid USD 100 liability | Original payout/history retained; exact inverse/unapplication; remaining payable returns from USD 90 to USD 100 where policy requires. |
| P5-23 | Repeat or concurrently submit the same reversal | One inverse effect; capacity, residual, company balance, original facts, and audit remain consistent. |
| P5-24 | Supplier returns an unapplied advance versus a supplier credit note | Distinct approved cash/obligation effects; no unrelated paid cost reopened or fictitious additional supplier charge. |
| P5-25 | Reduce a cost below its applied payout, or edit/delete a linked posted entry | Supported credit/reapplication/reversal or explicit exception; no clamped excess, lost application, or destructive original edit. |
| P5-26 | Same payout request replay after full settlement; conflicting payload | Original committed result on authorized replay; conflicting amount/company/currency/targets fail without another effect. |
| P5-27 | Same economic payout via different request key/caller; distinct legitimate lookalike payouts | First event cannot duplicate; genuinely distinct source identities survive without text-based merging. |
| P5-28 | Simultaneous payouts race for one residual or applications race for one advance | No overapplication/overspending or lost balance; explicit valid result/remainder/conflict under the command contract. |
| P5-29 | Reversal races new payment/source-cost revision | Consistent atomic state and exact retained history; no stale residual or double inverse effect. |
| P5-30 | Inject failure during payout, allocation, ledger, balance/status, or mandatory audit write | Entire required local operation rolls back; no partially settled flag, orphan payout, or one-sided success. |
| P5-31 | Wrong-company/foreign/missing/duplicate target, unsupported currency, stale source, or unauthorized actor | Explicit validated outcome; no silent target skip, cross-party settlement, fake actor, or arbitrary fallback. |
| P5-32 | Print/history response after partial payout, filtering, or notification failure | Committed partial/residual and actual FX/method shown; statement/notification does not duplicate or change financial facts. |
| P5-33 | Fresh/upgrade migration and legacy settled flags without verifiable allocations | Compatible original data preserved; ambiguous legacy linkage is classified, not fabricated as paid history. |
| P5-34 | Supported bulk/alternate caller failure and retry; unchanged independent accounts | Truthful all-or-nothing/per-item results, safe resume, stable payout identity, and no customer/supplier/portal cross-effects. |

### Top-level acceptance criteria

| Criterion | Required verification evidence |
| --- | --- |
| Partial and full payables remain mathematically correct and visible | P5-01 through P5-05 and P5-09 verify residuals, selection, ledger signs, and retained payment history. |
| Payout, advance, and credit applications conserve their source value | P5-04 through P5-08, P5-14, P5-21, and P5-24 distinguish gross obligations, unapplied balances, cash, and non-cash settlement. |
| Company and shipment supplier-payment states share exact allocation facts | P5-10, P5-11, P5-20, P5-31, and P5-32 verify scoped company/shipment/history/statement agreement. |
| Supplier cost, currency evidence, and original history are independent and preserved | P5-12 through P5-18 and P5-22 through P5-25 verify costs, FX, fees, correction signs, and original records. |
| Replays, concurrent requests, and failures cannot duplicate or corrupt settlement | Controlled PostgreSQL P5-23 and P5-26 through P5-30 verify identity, limits, state, retry, and rollback. |
| Connected callers and upgrade paths preserve truthful financial outcomes | P5-19 through P5-21 and P5-31 through P5-34 verify confirmation boundaries, supported adapters, authorization, committed responses, and legacy compatibility. |

Use controlled overlap/barriers for concurrent tests rather than sequential mocks or arbitrary sleeps. Compare identities, row counts, original/applying/reversing amounts, exact targets, and balances; duplicated entries can cancel numerically while still representing invalid financial events.

If a required test cannot run, record its exact command, missing prerequisite, attempted remedy, and unmet gate. Do not label a mock, exported-handler check, or static search as a passing PostgreSQL integration test.

## 7. Deliverables and output format

Deliver six connected capabilities, reusing existing modules rather than creating six unnecessary services/documents:

1. **Supplier payable and source-link model:** Exact recognized cost, company/currency, operational/vendor document provenance, shipment-share attribution, and adjustment identity, preserving independent customer pricing.
2. **Confirmed payout service:** Durable economic/request identity, supported confirmation lifecycle, method/FX/fee evidence, atomic posting/audit, and accurate committed results without initiating live money movement.
3. **Settlement allocation and advance controls:** Amount-level payout/credit/advance applications, partial residuals, deterministic selection, capacity enforcement, reapplication, and explicit excess/unassigned amounts.
4. **Supplier correction and reversal mechanism:** Preserved original payables/payouts, identified unapplication/reversal/credit/return effects, cumulative limits, and repeated/concurrent correction protection.
5. **Company/shipment status and statement integration:** Shared amount-based supplier-payment facts used by settlements, manual callers, company ledger, shipment views, and committed statement/history data; stable payout identity for Phase 6 matching.
6. **Supplier settlement regression and reconciliation evidence:** Focused public-workflow tests plus real PostgreSQL migration, rollback, and controlled concurrency results verifying G12 and the required cost/FX/audit dependencies.

Provide actual implementation, justified compatible schema/migrations, and immediately dependent caller changes. Persist a Phase 5 engineering report containing source-linked prerequisites, policy/financial contract, implemented behavior, compatibility/legacy exceptions, validation results, and Phase 6/7 handoff. Unused interfaces or six report sections alone are not completed capabilities.

Use these report tables:

- **Coverage:** Gap/requirement | Current mismatch | Implemented behavior | Connected callers | Acceptance tests | Complete/partial/blocked.
- **Financial facts:** Payable/payout/advance/credit/return concept | Direction/currency | Source identity | Amount limits/derivation | Historical compatibility.
- **Allocation:** Payout/credit source | Payable/source/company | Shipment share or unassigned scope | Applied/reversed/residual value | Capacity/uniqueness rule.
- **Lifecycle:** Current state | Requested command | Confirmation/permission evidence | Atomic ledger/application effect | Derived state | Replay/conflict outcome.
- **Validation:** Test ID | Command/database mode | Fixture | Expected | Actual | Passed/failed/blocked.
- **Handoff:** Remaining issue | Owning phase/gap | Required source/payout/application contract | Blocker or evidence needed.

Include a concise Mermaid diagram of the **implemented** obligation -> confirmed payout/credit source -> exact allocation -> residual/status/ledger/audit flow, including unapplied advances and reversal/return lineage. Clearly distinguish supplier cost, cash payout, non-cash settlement, and bank confirmation; do not diagram an aspirational service as already implemented.

Update the phase map with real deliverable links and G12 status supported by tests. The final response must lead with the verified outcome, link implementation/report/evidence, summarize important monetary checks, identify failed/blocked gates and cross-phase dependencies, and state whether Phase 5 is complete or partially complete. Synthetic/local validation is not production repair or deployment.

## 8. Quality control and self-verification

- Trace all G12 components to implementation, connected callers, and measurable tests: amount-level allocation, partial residual, reselection/replay, FX consistency, shipment attribution, correction, and statement truthfulness.
- Reconcile gross obligations, approved adjustments, cash paid/returned, non-cash settlement, active/reversed applications, unapplied advances, and net account position separately. Net balance alone cannot prove every payable is settled.
- Verify supplier/customer independence and original counterparty provenance. Settlement must not modify selling price, customer receipt/invoice state, portal-only balances, or operational shipment/getpass status.
- Review every changed direct entry, keyword-coercion, edit/delete, transfer, import, and alternate payment path for settlement bypasses. Preserve useful supported correction workflows; an undocumented bypass or blanket disabling guard is not closure.
- Confirm real actor, exact target ownership, valid monetary/FX inputs, source/replay identity, deterministic order, and explicit failures. Avoid broad catches, guessed historical applications, text-based deduplication, and rate fallbacks that pretend to be valid financial data.
- Verify returned/history/statement data use committed allocations and balances. Printing, notification, or report filtering cannot determine whether cash moved or an obligation is open.
- Run focused Prisma/client/type/lint/regression checks and inspect the final diff for unrelated or sensitive changes. Revalidate any caused failures and update directly dependent contracts.
- Check report links, diagrams, gap coverage, classifications, and completion claims against actual evidence. Required PostgreSQL checks remain blocked if the environment is unavailable; mocks or a handler-type assertion do not satisfy them.

## 9. Completion enforcement

Phase 5 is fully complete only when every mandatory applicable gate below is satisfied:

- [ ] Actual Phase 1-3 policy, schema, source-cost, posting, balance, FX, identity, reversal, and audit prerequisites are verified without fabricated decisions or implementation claims.
- [ ] G12 has connected implementation and end-to-end evidence; G11/G13/G15/G17/G21/G23/G24 dependencies and remaining cross-phase work are explicitly scoped.
- [ ] Supplier obligations retain exact independent amounts, companies, currencies, recognition evidence, and source/shipment-share identities.
- [ ] Confirmed payout and amount-level applications conserve source value and payable residuals; partial items remain visible and already settled obligations cannot consume funds twice.
- [ ] Existing advances/credits apply without another cash effect; excess/unassigned amounts remain explicit and gross liabilities are not hidden by net account position.
- [ ] Payout base/original amount, rate/provenance, method, fees, effective date, and confirmation state are validated and preserved accurately.
- [ ] Company ledger, outstanding-payable lists, settlement history, shipment supplier-payment status, and statement data derive from the same exact application facts.
- [ ] Supported reversals, credit notes, cost corrections, and supplier cash returns preserve originals and have distinct correct effects and repeated/concurrent protection.
- [ ] Applicable company/manual/alternate callers use shared commands with true actors, correct permissions, scoped targets, truthful results, and stable economic/replay identities.
- [ ] Payout/application/balance/state/audit writes are atomic locally; provider confirmation boundaries, if present, do not imply a database rollback reverses external cash.
- [ ] Sequential/different-key replay, conflicting payloads, concurrent payout/advance/reversal/source changes, and failure injection pass on isolated PostgreSQL.
- [ ] Necessary migrations and directly dependent types/callers remain compatible; relevant regression, integration, concurrency, Prisma/client, lint, and type checks pass.
- [ ] All six capability deliverables and six top-level acceptance criteria have persistent source-linked implementation and verification evidence.
- [ ] Documentation, legacy exceptions, bank-matching facts, downstream handoff, and accurate phase/G12 status are linked from the phase map.
- [ ] No fabricated historical payout/application, production data repair, unrelated refactor, unrequested deployment, or live money transfer/return is included.

Continue until the authorized implementation and validation are complete. Fix failed acceptance checks and verify the actual financial result rather than stopping at a plausible UI response. Complete independent work when blocked, but do not bypass unresolved accounting decisions or mandatory PostgreSQL checks. If any required gate remains unmet, report **partially complete** with precise remaining actions. A settled flag, printed statement, new prompt, unused helper, mocked test, or deferred note is not evidence that supplier settlement is correct.
