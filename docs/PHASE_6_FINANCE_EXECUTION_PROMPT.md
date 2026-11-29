# Phase 6 execution prompt: Bank reconciliation and consistent financial reporting

Execute Phase 6 of the JACXI Shipping financial remediation plan end to end. Implement normalized bank ingestion and business reconciliation, connect shared financial facts to the affected reports and current callers, validate actual monetary outcomes, and deliver persistent, reviewable results. Do not stop at a matching label, another dashboard formula, unused services, or a further prompt.

## 1. Context, purpose, and prerequisites

JACXI Shipping records vehicle purchases/shipping services, operational and office expenses, customer invoices and receipts, supplier obligations and payouts, bank imports, and portal finance. Existing imports can create counterparty ledger entries directly, while reporting APIs aggregate different combinations of invoice lines, shipment prices, expenses, and ledger movements. These combinations can double count cash/revenue or produce incompatible profit, aging, and account balances.

The objective of the wider project is one traceable financial meaning per economic event, preserved history, conserved applications, and consistent modules. Phase 6 connects bank observations to established business postings and derives financial reports from the verified recognition, billing, customer settlement, and supplier settlement facts. It does not infer completed payment merely because an invoice or bank-import row exists.

Read the [financial investigation and phase map](./FINANCE_INVOICING_LEDGER_MAP.md), especially the reporting matrix, financial invariants, gap register, and Phase 6 scope. Findings were initially recorded against revision `27aa6e4`; recheck current source/schema/callers. Earlier mocked source checks reproduced USD 100 of shipping counted as USD 200 container revenue and USD 100 customer fare less USD 60 supplier cost appearing as USD 160 company profit instead of USD 40. These are source-level findings, not production exposure measurements or PostgreSQL validation.

Primary gaps:

- **G14:** Revenue, supplier costs, operating expenses, AR aging, cash measures, and period/currency/status rules differ across reports and their callers.
- **G16:** Bank import is treated as a new posting or import linkage rather than matching an identified real receipt/payout; provider and company-import coverage is inconsistent.

Verify actual prerequisite implementations and evidence:

1. **Phase 1:** Confirmed recognition, field meanings, account ownership, currency/rate dates, tax/pass-through treatment, vendor/operating-expense scope, portal boundary, and general-ledger boundary.
2. **Phase 2:** Shared money/FX snapshots, deterministic balances, atomic economic/request identity, reversals, posting-state validation, and transactional financial audit.
3. **Phase 3:** Canonical economic sources, protected invoice snapshots, exact charge/debt/source lineage, independent supplier costs, and signed supplements/credits.
4. **Phase 4:** Confirmed customer receipts/refunds, exact applications, unapplied credit, and reliable residual customer obligations.
5. **Phase 5:** Confirmed supplier payouts/returns, amount-level applications, unapplied advances, and reliable residual supplier obligations.

The [Phase 1 prompt](./PHASE_1_FINANCE_EXECUTION_PROMPT.md), [Phase 2 prompt](./PHASE_2_FINANCE_EXECUTION_PROMPT.md), [Phase 3 prompt](./PHASE_3_FINANCE_EXECUTION_PROMPT.md), [Phase 4 prompt](./PHASE_4_FINANCE_EXECUTION_PROMPT.md), and [Phase 5 prompt](./PHASE_5_FINANCE_EXECUTION_PROMPT.md) are specifications, not proof those implementations ran. Phase 6 depends on both customer and supplier settlement facts. Do not invent prerequisite services, authoritative policies, reliable historical applications, or a complete general ledger. Continue independent authorized work when a dependency is blocked and report exactly which outcome cannot yet be verified.

The investigated stack is Next.js, TypeScript, Prisma, and PostgreSQL with Windows command/path conventions. Follow current repository/framework guidance, existing scripts and tests, and supported integration contracts. Preserve unrelated worktree changes and customer data.

## 2. Expert role and responsibilities

Act as a senior financial-data and reconciliation engineer specializing in bank-feed normalization, cash-to-business matching, AR/AP subledgers, recognition-based financial reporting, immutable financial evidence, and transactional PostgreSQL integration.

Own correctness from external bank observation through authorized reconciliation to the established receipt/payout or supported create-once command, and from authoritative economic facts through reporting totals and drill-down. Distinguish bank movement, received/paid cash, revenue/cost recognition, credit adjustment, gross outstanding obligation, net counterparty position, and forecast.

Use approved policies and executable evidence. Do not use amount/date/description similarity as proof of duplicate money, confuse a connected account's owner with the customer debtor, or turn missing data into zero. Prefer connected existing helpers and clear reporting contracts over a new data warehouse or speculative accounting platform.

## 3. Objectives, scope, and source map

**Objective:** An imported bank transaction is preserved as evidence, linked to a business event without posting it twice, and reflected in consistent cash/reconciliation measures; financial reports reconcile to common recognition, obligation, receipt, payout, and adjustment facts with explicit scope, dates, and currency.

| Gap/dependency | Required outcome | Boundary |
| --- | --- | --- |
| G16 | Stage source/account-scoped bank facts, identify existing business receipts/payouts, apply amount-conserving matches, and create missing business postings only through authorized shared commands. | Unmatched evidence does not automatically debit/credit a counterparty account or prove a receipt. |
| G14 | Common source-linked metric definitions and consistent APIs for revenue, costs, margin, operating profit, gross AR/AP, cash, aging, and forecasts. | Do not relabel supplier documents as customer revenue or equate cash payment with accrued profit. |
| G13/G15 foundations | Preserve historical FX and consistent account projection, scopes, and exclusions. | Do not reprice issued amounts at current rates or add another balance formula. |
| G17/G23 foundations | Atomic match identity, capacity/concurrency protection, replay, revision history, and audit. | A source uniqueness index or imported-row MATCHED label alone is not business reconciliation. |
| G24 accounting boundary | Integrate vendor/office/portal facts according to confirmed ownership and recognition policy. | Do not claim complete company financial statements or cash control when the selected subledger scope cannot support them. |

### Source and caller starting points

| Area | Existing components |
| --- | --- |
| Data models and migration history | [Schema](../prisma/schema.prisma), [migrations](../prisma/migrations) |
| Provider ingestion | [Plaid sync](../src/lib/financial/plaidSync.ts), [Finicity sync](../src/lib/financial/finicitySync.ts), [bank sync cron](../src/app/api/cron/sync-bank-transactions/route.ts) |
| CSV ingestion and source flags | [Customer CSV import](../src/app/api/ledger/import-bank-csv/route.ts), [company CSV import](../src/app/api/finance/companies/[id]/ledger/import-bank-csv/route.ts), [CSV parser](../src/lib/financial/bankOfAmericaCsv.ts), [bank-import metadata](../src/lib/financial/bankImportSources.ts) |
| Reconciliation consumers | [Banking screen](../src/app/dashboard/finance/banking/page.tsx), [ledger API](../src/app/api/ledger/route.ts), [company ledger API](../src/app/api/finance/companies/[id]/ledger/route.ts), [mobile finance adapter](../mobile/src/api/finance.ts) |
| Business receipts and payouts | [Customer receipt API](../src/app/api/ledger/payment/route.ts), [refund API](../src/app/api/invoices/[id]/refund/route.ts), [supplier settlement API](../src/app/api/finance/companies/[id]/settlements/route.ts), [transfers](../src/lib/ledger-transfer.ts) |
| Core financial/aging reports | [Financial reports](../src/app/api/reports/financial/route.ts), [invoice AR aging](../src/app/api/reports/ar-aging/route.ts), [older due aging](../src/app/api/reports/due-aging/route.ts), [cash-flow forecast](../src/app/api/reports/cash-flow/route.ts) |
| Profit and analytics APIs | [Container P&L](../src/app/api/reports/container-pl/route.ts), [company P&L](../src/app/api/reports/company-pl/route.ts), [general analytics](../src/app/api/analytics/route.ts), [financial summary](../src/app/api/analytics/financial-summary/route.ts), [profit margins](../src/app/api/analytics/profit-margins/route.ts), [analytics AR aging](../src/app/api/analytics/ar-aging/route.ts) |
| Operating costs and account summaries | [Office expense stats](../src/app/api/finance/office-expenses/stats/route.ts), [expense API](../src/app/api/finance/office-expenses/route.ts), [customer summaries](../src/app/api/ledger/summary/route.ts), [company reports](../src/app/api/finance/companies/[id]/reports/route.ts) |
| Report callers and alternate access | [Financial report screen](../src/app/dashboard/finance/reports/page.tsx), [aging screen](../src/app/dashboard/finance/reports/aging/page.tsx), [analytics screen](../src/app/dashboard/analytics/page.tsx), [MCP provider](../mcps/jacxishipping/src/data-provider.ts) |
| Money, tests, and tooling | [Money helpers](../src/lib/financial/money.ts), [FX snapshots](../src/lib/financial/fx-snapshot.ts), [CSV tests](../src/lib/financial/bankOfAmericaCsv.test.ts), [financial helper tests](../src/lib/financial-gaps-resolution.test.ts), [package scripts](../package.json) |

Recheck source adapters, route contracts, UI/mobile/MCP queries, exports, and authorization before changing semantics. A new correct report endpoint does not resolve G14 if existing callers still use a contradictory calculation. Keep immediately necessary interaction changes in scope; broader visual redesign, schedules, and full document parity remain Phase 7.

## 4. Detailed requirements and constraints

### A. Normalized bank facts and account ownership

- Separate imported bank evidence from business postings. Preserve the source row/transaction, revision, account/institution/provider identity, legal/economic owner, original currency/amount, normalized cash direction, posted/authorized dates, pending/removed status, and import provenance.
- The user connecting a bank account or uploading a CSV is an actor, not automatically the debtor or supplier. Validate explicit bank-account ownership and allowed company/customer/portal boundary before matching or creating a business posting.
- Normalize cash inflow/outflow from documented provider/account semantics. Plaid, Finicity, CSV signed amounts, debit/credit columns, and credit-card liability accounts may use different conventions. Do not reuse a customer-ledger DEBIT/CREDIT label as universal bank cash direction.
- Keep provider-native identifiers namespaced to their actual uniqueness scope. Include source/account/item scope where necessary; a transaction ID or CSV fingerprint must not collide with another provider/account or expose another owner's data.
- Preserve multiple import observations of one physical bank event as provenance when an evidence-backed canonical event link is established. Distinguish exact same-source replay from cross-source duplicate candidates and genuinely different lookalike transactions.
- For CSVs without reliable transaction IDs, use a documented import/statement/row-occurrence identity strategy. Do not collapse legitimate identical date/amount/description rows with a simple hash or make overlapping statement imports multiply already identified events.
- Parse currencies, signs, dates, decimal separators, summary rows, and references explicitly. Reject or return bounded row errors for invalid inputs; never silently drop bad rows or treat opening/closing balance summary lines as cash events.
- Cover customer/company CSV, Plaid, Finicity, and actual cron/manual sync callers. Preserve compatible linkage for prior rows; imports that formerly posted ledger entries must be classified for Phase 8 rather than deleted or reposted automatically.
- Pending, posted, modified, removed, and replacement transaction identities must be explicit. A pending-to-posted provider transition must not create two business receipts, and a removed observation is not authority to delete a confirmed business payment.
- Persist sync cursor/checkpoint progress consistently with accepted staged records. A failed page/import cannot advance beyond lost facts; replaying an overlap/page must be safe. Return truthful per-source/page/row outcomes and avoid a generic success when part of the ingestion failed.

### B. Matching and authorized create-once posting

- Match bank events to exact business receipt/payout/return/refund/transfer/expense identities, not only to an invoice or ledger row sharing a number. An unpaid invoice plus inbound bank evidence requires the supported receive/apply command if no receipt exists; an invoice reference alone does not settle it.
- Use the Phase 4/5 confirmed amount/currency/party/source facts and Phase 2 atomic identity contract. Matching an existing receipt or payout adds reconciliation evidence without another cash or counterparty posting.
- Matching suggestions must show the evidence, confidence/rule, residual amounts, and competing candidates. Amount/date/description similarity alone cannot justify irreversible automatic matching or deleting a duplicate. Ambiguous candidates remain reviewable and unresolved.
- Automatic matching, if implemented, requires a documented approved deterministic rule with unique compatible evidence and the same validation as manual confirmation. Do not introduce machine-learning or broad heuristic infrastructure unnecessarily.
- An authorized create-from-bank operation must explicitly select/validate business kind, party, account, currency, evidence, and application scope; invoke the shared receipt/payout/approved expense or transfer command once, then match its committed identity atomically where supported. Never default every incoming bank row to revenue/customer receipt or every outgoing row to supplier cost.
- Distinguish create-once authorization from mere import permission. Preserve true initiating actor and command provenance; no fabricated owner or fallback identity to satisfy a foreign key.
- Support the actual required cardinality: one bank event may cover several business events, and one business event may clear through several bank observations. Store explicit amount-level reconciliation allocations/grouping or an equally enforceable model rather than copying full amounts onto every link.
- Conserve match capacity on both bank and business sides. Separate gross receipt/payout, net bank settlement, bank fees, FX differences, and rounding under approved policies; do not silently write off residuals to call a match complete.
- Recognize internal transfers between controlled accounts as transfers. The two observed bank legs must not become new customer revenue and supplier expense, and consolidated transfer cash movement must not be counted twice.
- A match state such as MATCHED means all required compatible value is accounted for by valid business links under its declared rule. A row being imported, similar to another row, or linked to its own newly created entry is not enough.

### C. Reconciliation lifecycle, statements, and exceptions

- Define unmatched, suggested, partially matched, confirmed matched, disputed/review-required, ignored, and removed/replaced semantics as needed by actual workflows. Keep ingestion state, match state, cash confirmation, and business posting state separate without adding unnecessary parallel status frameworks.
- Unmatch/reclassify through preserved audit/revision history. Removing a reconciliation link does not reverse the real receipt/payout; a business reversal uses the Phase 4/5 command with appropriate evidence. Do not delete original money to make an import reconcile.
- A provider correction to a matched amount/currency/date/account must invalidate or revalidate the affected match explicitly and surface a discrepancy. Do not overwrite immutable posted money or leave an incompatible MATCHED record silently valid.
- Preserve observation tombstones/replacement links and explicit legacy relationships. A feed deletion/refresh cannot erase customer receipt history, supplier payout evidence, or financial audit.
- Reconcile a statement within the correct bank account, currency, period, and balance basis: opening balance plus signed eligible bank movement equals statement closing balance. Compare the appropriate recorded cash/control facts only where that accounting boundary exists.
- Keep outstanding/unpresented business payments, deposits in transit, unmatched bank rows, bank-only fees, and reporting timing differences visible. A matching numeric closing balance does not prove transaction-level reconciliation; offsetting unresolved items remain exceptions.
- Do not compare a customer's receivable balance or supplier net payable directly to a bank account balance and call the difference a bank reconciliation. If the product lacks full cash-control accounts, label its supported transaction-matching scope and unavailable book-to-bank certification explicitly.
- Provide actionable exception categories, exact remaining values, source IDs, actor/audit evidence, and bounded sanitized samples. Missing account mapping, incomplete feeds, stale matches, unsupported currency, failed queries, or unresolved legacy ownership cannot become zero differences or a passing badge.

### D. Authoritative financial fact and metric contract

- Define one shared set of source-linked financial facts from the prior phases: recognized customer revenue/adjustments, independent incurred supplier costs, operating costs, invoice obligations, customer receipt/refund applications, supplier payout/return applications, and original/base currency evidence.
- State each metric's scope, recognition basis, sign, source identity, included/excluded states, economic date, as-of cutoff, currency conversion, drill-down, and treatment of corrections. Reuse facts/queries/helpers rather than duplicating formulas per endpoint.
- Separate billed value from recognized revenue and received cash. Separate incurred costs from supplier payouts. A draft, paid flag, purchase-price pass-through, or vendor invoice label is not an independent revenue source.
- Calculate gross margin as approved recognized selling revenue less attributable recognized supplier/service costs. Calculate operating profit by applying approved operating-cost/compensation treatment; keep separately recognized FX, fees, taxes, and non-operating items explicit.
- Remove invoice-plus-shipment-price double counting and supplier payable signs that increase profit when cost is incurred. Principal receipt/payout/matching activity must not change accrual gross margin; an actual fee/cost adjustment or recognized FX effect follows its distinct policy.
- Apply invoice discounts, tax liabilities/recoverable tax, credit notes, damage compensation/recovery, and vehicle purchase/pass-through policy once. Do not subtract the same negative invoice line and customer credit again as two expenses, or include purchase revenue without its required cost/accounting counterpart.
- Count an operational expense and its payable/ledger representation as one recognized cost, not independent costs. Vendor document linking, settlement, bank matching, or later current assignment cannot create another expense.
- Define report group attribution across customers, suppliers, shipments, containers, service types, and source stages. A supplier/company view is a JACXI attribution view unless explicitly defined otherwise, not the supplier's own financial statement. Group totals and unassigned amounts must reconcile without copying shared costs/revenue to every group.
- Do not add a data warehouse or general ledger solely to render reports. If approved recognition facts cannot support a requested metric, expose the limitation and missing prerequisite instead of fabricating a total.

### E. AR/AP, aging, and cash-flow measures

- Calculate invoice/customer AR and supplier AP from current net obligations and valid applications/reversals/credits, not raw status lists or shipment price. Include partial and sent documents whenever an eligible residual obligation exists.
- Keep gross customer debt, unapplied customer credit, gross supplier payable, unapplied supplier advance, and net counterparty position distinct. Do not silently offset unrelated customer/supplier balances to make collection exposure disappear.
- Include uninvoiced recognized obligations separately where policy requires; do not pretend every debt is invoice-aged or omit it from a labeled total without disclosure.
- Use contractual due dates for aging; preserve the same invoice's residual across its shipment attributions. Do not age an entire shipment by creation date when its invoice is not yet due, or use the earliest invoice date to age all separate invoices on that shipment.
- Define current/not-yet-due, overdue bands, exact boundary days, timezone/calendar policy, and an unknown-due-date bucket. Missing due dates must remain visible; future-due items must not fall back to old shipment age. AR aging may offer overdue-only mode, but its scope/labels must not imply complete AR.
- Apply equivalent supplier due-date/residual rules to AP where data exists. Unknown dates remain unclassified/visible rather than automatically overdue or settled.
- Separate actual cash received/returned/paid from forecasts and bank clearing. A pending payment, matched observation, unapplied-credit application, or non-cash setoff is not another actual cash event.
- Forecast expected customer receipts, supplier payouts, approved office/operating cash outflows, and opening/projected cash only where reliable source schedules/balances exist. Prevent already funded applications or actual payouts from also remaining forecast amounts.
- Keep undated obligations, overdue collection assumptions, currencies/rates, and uncertainty explicit. Do not silently assign a due date, forecast every overdue item as collectible tomorrow, or report a full cash-flow statement when only receivable receipts are modeled.
- Preserve forecast FX/scenario assumptions separately from historical posting snapshots. Forecast changes must not reprice invoices, receipts, payables, or actual settlement evidence.

### F. Periods, currency, historical consistency, and completeness

- Validate date parameters and define inclusive/exclusive bounds and business timezone consistently. Use the appropriate economic dates for revenue, cost, receipt, payout, due aging, and bank posting; createdAt must not substitute for all those meanings.
- Apply time/party/currency/status scope consistently to both sides of a comparison. A period-filtered supplier payout cannot be subtracted from all-time shipment revenue and called period profit.
- Define the difference between economic as-of date and recorded/imported knowledge cutoff. Recompute past results from available historical events or label them as restated/current-knowledge views; do not claim reproducible historical status from mutable present-day flags alone.
- Read related financial totals from a consistent database snapshot or documented revision/cutoff so concurrent settlement does not yield a header total from before a payment and drill-down from after it. Avoid long transactions holding locks during external provider calls.
- Aggregate compatible original currencies or approved base amounts with preserved rates and precision. Never relabel unconverted AED/AFN values as USD or use today's rate for recognized historical totals. Report missing-rate values/counts explicitly.
- Summary totals must cover the whole authorized result set, not the first table page or a bounded evidence sample. Drill-down row sums, group totals, unknown/unassigned buckets, and grand totals must reconcile under the documented filters.
- Reports and read-only previews must not repair balances, create payments, change match states, or materialize economic facts silently. Explicit import/match/create commands are separate authenticated actions.
- Define result metadata: report/match version, scope, generated time, as-of/knowledge cutoff, currency and rate basis, included/excluded/unknown counts, completeness status, and stable drill-down identities. Missing schema/data/query/provider coverage must not look like a complete zero-result report.

### G. Current caller integration and compatibility

- Route existing financial/analytics/aging/company/container report APIs through the approved shared facts, retaining compatible response shapes where possible and documenting intentional semantic corrections. Do not leave an old path computing contradictory values simply because a new endpoint is correct.
- Update immediately dependent web/mobile/MCP adapters, labels, exports, and tests to the same metric definitions. Broader UI polish, scheduled notifications, and document redesign remain Phase 7; essential match confirmation/exception interaction must work now if required to execute the new reconciliation workflow.
- The banking screen's import preview and reconciliation badges must distinguish import acceptance, statement arithmetic, transaction matching, and actual book-to-bank reconciliation. A preview must not promise a customer ledger ending balance when the new operation only stages bank facts.
- Cover company CSV and both provider sync paths consistently; remove direct-posting bypasses where the approved workflow now requires staging. Preserve legitimate legacy use through explicit migration/adapter behavior, not hidden auto-posting defaults.
- Match/create/unmatch/correction and sync commands reuse Phase 2 identity/transaction/audit foundations and Phase 4/5 business commands. Preserve actor/source and current authorization before returning replay evidence; retries must not create more business cash or duplicate matches.
- Provide stable business identities and reconciliation status to Phase 7/8. Keep old ambiguous imported ledger entries as classified exceptions for historical review; a matching UI does not authorize silently deleting them or reconstructing their receipts.

### H. Concurrency, validation, data protection, and scope controls

- Enforce source/account ownership and amount capacity on both sides of a match. Protect simultaneous match/create, provider/CSV overlap, sync pages, unmatch, corrections, and business reversal against duplicate posting or incompatible matched state.
- Use database-backed identity/constraints and transactional state/version checks with bounded valid retries. Resolve conflicts outside an aborted PostgreSQL transaction. Store ingestion progress with accepted facts and return truthful partial-source outcomes.
- Reject invalid requested targets, unsupported account kinds/currencies, non-finite values, malformed rows/dates, foreign-party matches, stale candidates, and unauthorized commands explicitly. Do not silently skip a requested monetary action or invent source ownership.
- Keep mandatory financial/matching audit durable and transactionally consistent where required. Observational import errors can be logged separately; a failed provider call must not create a fake posting or swallow a missing reporting domain.
- Make only justified compatible schema/migration changes for staged facts, revisions, matches, and required reporting indexes/links. Preserve applied history and financial originals; do not consolidate ambiguous legacy records to satisfy a new unique index.
- Use existing packages, parsers, helpers, validation, localization, and test mechanisms. Restore dependencies only after manifest changes or a selected missing-tool failure; avoid speculative platforms, new provider integrations, or unrelated refactors.
- Test using isolated synthetic PostgreSQL targets and recorded/synthetic provider fixtures. No live bank connection changes, money transfers, production repair, schema reset/push, or mass reposting are authorized by this task. Keep credentials and bank/customer data out of reports and third-party systems.
- Do not commit, deploy, or run historical repair batches unless separately requested. Stop only task-owned temporary services and clean up explicitly created test resources.

## 5. End-to-end execution framework

### Step A - Verify prerequisites and establish coverage

1. Read current repository instructions, actual Phase 1-5 evidence, source/schema/migrations, and existing tests/callers.
2. Build a provider/account/import/match coverage matrix and a report-to-source/formula/caller matrix for every affected path. Reproduce the duplicate-cash, doubled container revenue, supplier-profit-sign, and partial-aging mismatches on synthetic fixtures.
3. Confirm account ownership, bank direction, recognition/date/currency policies, and available source IDs. Identify missing capabilities and legacy ambiguities without assuming approval or prior completion.
4. Define the smallest connected changes and exact completeness limits; continue independent work while blocked prerequisites remain visible.

### Step B - Define bank and reporting contracts

1. Specify bank observation identity/revision/state, cross-source event provenance, normalization, cursor/replay semantics, and matching capacity on both sides.
2. Define match versus create-once/unmatch/correct commands and the supported one-to-many/many-to-one allocation cases, fee/FX treatment, automatic-match eligibility, and authorization.
3. Define common metric facts, recognition/status/date/currency filters, AR/AP/aging/forecast scope, historical cutoffs, and report drill-down/completeness metadata.
4. Implement justified compatible schema/constraint/index changes and validate isolated fresh/upgrade paths without rewriting historical money.

### Step C - Implement ingestion and business reconciliation

1. Adapt CSV, Plaid, Finicity, company imports, and actual manual/cron callers to the approved evidence-staging flow.
2. Implement exact match, supported suggestions/confirmation, authorized create-once via Phase 4/5 commands, amount capacity, and preserved unmatch/correction history.
3. Handle pending-to-posted/modified/removed observations, overlapping imports, pagination/checkpoint failures, and ambiguous candidates explicitly.
4. Connect minimum required banking/adapter interactions and truthful preview/error states; preserve prior imported financial records as legacy exceptions rather than automatically reposting them.

### Step D - Implement shared reporting and current consumers

1. Extract/reuse authoritative recognition, obligation, receipt, payout, adjustment, and operating-cost facts and shared metric calculations.
2. Correct container/company/financial/analytics revenue and cost formulas, account scope, partial AR/AP, invoice due-date aging, and cash actual/forecast separation.
3. Connect existing APIs and immediate web/mobile/MCP/export callers so the same metric/scope yields the same result. Keep unknown/unassigned/missing-rate domains visible.
4. Provide consistent snapshots/cutoffs, summary/drill-down reconciliation, currency/period metadata, and honest completeness/exception results.

### Step E - Verify, review, and hand off

1. Run focused normalization/matching/metric unit tests and complete public API/service fixtures.
2. Verify actual PostgreSQL replay, concurrent match/create/correction, rollback/cursor behavior, report snapshots, and compatible migrations using controlled overlap.
3. Reconcile bank evidence and business links, report groups/details/grand totals, source AR/AP/application facts, and unchanged independent customer/supplier/portal scopes.
4. Run relevant Prisma/client/type/lint/regression checks; fix caused issues and retest affected outcomes. Review remaining legacy endpoint/import bypasses before claiming coverage.
5. Persist the actual data/metric contracts, implementation evidence, unresolved historical exceptions, and Phase 7/8 handoff; update G14/G16 and phase status only to the level supported by results.

## 6. Quality assurance and measurable acceptance tests

Use existing runners, isolated synthetic PostgreSQL databases, and provider fixtures. Record exact normalized amounts/directions, business and observation identities, match capacities, report values/counts, dates/currencies, and failure outcomes. Do not validate only HTTP success or matching totals that conceal duplicate rows.

| ID | Scenario | Required result |
| --- | --- | --- |
| P6-01 | Import a bank row matching an existing USD 100 customer receipt | One receipt/account effect remains; observation links to that receipt without another CREDIT or application. |
| P6-02 | Import bank evidence for an existing supplier payout | One payout and its applications retained; bank match adds evidence, not a second company DEBIT or supplier cost. |
| P6-03 | Reimport the same provider page/CSV statement | Stable staged identities and business effects; no duplicate observations incorrectly counted as new money or lost legitimate row occurrences. |
| P6-04 | CSV/Plaid/Finicity observations of the same event and separate lookalike events | Evidence-backed grouping preserves all source provenance; ambiguous duplicates remain candidates; genuinely different events are not merged by appearance. |
| P6-05 | Same native ID on different provider/account/owner scopes | Correctly namespaced isolation; no collision or another party's matched result disclosed. |
| P6-06 | Provider and account-type sign differences, CSV summary/quoted/invalid rows | Correct bank inflow/outflow, currency/date parsing, no summary-line cash events, and explicit bounded invalid-row outcomes. |
| P6-07 | Pending transaction becomes posted or changes provider ID | One underlying business event, preserved replacement/provenance linkage, and no usable funds fabricated from pending evidence. |
| P6-08 | Matched observation is modified or removed | Match revalidated/review-required appropriately; original confirmed receipt/payout/audit not overwritten or deleted. |
| P6-09 | No existing business posting and an authorized create-from-bank request | Appropriate Phase 4/5/approved command creates the exact business event once; import alone does not choose debtor or create money automatically. |
| P6-10 | Several candidate receipts have equal amount/date/text | Ambiguity visible; no unsupported automatic match, duplicate deletion, or arbitrary first-candidate posting. |
| P6-11 | One bank deposit covers multiple receipts or several bank rows clear one payout | Explicit amount-level grouping conserves capacities on both sides; gross/net/remaining amounts reconcile without full-value duplication. |
| P6-12 | Net bank settlement includes a fee/FX difference | Exact business amount and separately classified difference; no silent write-off or duplicate revenue/cost. |
| P6-13 | Internal transfer appears on two controlled bank accounts | Correct linked transfer evidence; consolidated movement is not customer revenue plus supplier expense. |
| P6-14 | Unmatch/reclassify a confirmed link; business event later reverses | Preserved match history; unmatch alone does not reverse money; dependent state and exceptions update explicitly. |
| P6-15 | Unauthorized/foreign account or customer, stale candidate, incompatible currency | Explicit rejected action; no cross-party match, guessed owner, or partial financial effect. |
| P6-16 | Statement opening USD 100, inflow USD 40, outflow USD 10, closing USD 130 | Bank arithmetic reconciles for that account/period; unresolved links remain visible and counterparty balance is not misused as bank cash. |
| P6-17 | Statement balance matches despite offsetting unmatched items | Numeric arithmetic does not hide transaction-level exceptions or certify complete reconciliation. |
| P6-18 | USD 100 invoiced/recognized fare also stored on the shipment | Exactly USD 100 recognized revenue in matching container/shipment/all-company scope, not USD 200. |
| P6-19 | USD 100 recognized revenue and USD 60 supplier cost before/after principal payout | Gross margin USD 40 both times; payable incurrence is not added to profit and payout is not a second expense. |
| P6-20 | USD 10 additionally incurred operating cost, unpaid/paid/cancelled cases | Operating profit reflects the confirmed recognition policy once; cash timing and cancellation stay distinct from gross margin. |
| P6-21 | Customer invoices drafted/issued/voided/refunded with credit notes and adjustments | Recognition versus billed/cash facts follow policy; inactive documents and credits are neither blindly included nor counted twice. |
| P6-22 | Vehicle purchase/pass-through, taxes, discount, damage compensation/recovery | Consistent approved revenue/cost/tax treatment and independent supplier facts; no duplicate credit or unmatched purchase accounting. |
| P6-23 | USD 100 invoice with USD 40 valid application and SENT/PARTIALLY_PAID state | AR residual USD 60 appears consistently; prior receipt allocation markers do not reduce it a second time. |
| P6-24 | USD 100 supplier payable with USD 10 valid application and separate advances | AP residual USD 90; gross payable, unapplied advance, and net position remain distinct and match Phase 5 facts. |
| P6-25 | Future/missing due date, exact aging boundaries, different invoices on one old shipment | Current/unknown/overdue buckets explicit and complete; invoice residuals age by their own contractual dates, not shipment creation. |
| P6-26 | Same invoice/cost attributed to several shipments/containers/companies | Deterministic approved group shares and unassigned bucket sum to total; no replicated full revenue/cost. |
| P6-27 | Period filters, business timezone boundaries, and backdated adjustment/receipt | Correct economic dates and as-of/knowledge semantics on both sides; present-day flags do not fabricate a historical state. |
| P6-28 | Historical AED/AFN facts, subsequent rate change, or missing snapshot | Approved base totals preserve original rate evidence; no raw currency sum, current-rate repricing, or silent zero/missing-rate exclusion. |
| P6-29 | Actual receipt/payout versus forecast, pending events, credits, and overdue/undated items | Actual cash counted once; funded obligations not forecast again; receipts/payouts/office schedules and uncertainty labeled correctly. |
| P6-30 | Same metric/scope through old/new report APIs, web/mobile/MCP/export data | Equivalent results and definitions, not parallel contradictory formulas; compatible shapes/semantic changes explicit. |
| P6-31 | Pagination/sampling, absent data domains, missing schema/query failure | Full summary independent of page/sample limit; unknown/completeness/errors surfaced, not a passing zero report. |
| P6-32 | Concurrent same-event match/create via import and manual caller | One supported business posting and valid capacity; durable economic/replay identity prevents double cash. |
| P6-33 | Match races another match, unmatch, provider correction, or business reversal | Transaction/version checks prevent overmatching or stale confirmed state; preserved history and exact valid final links. |
| P6-34 | Failure during staged page, cursor write, business posting, match allocation, or mandatory audit | Required transaction rolls back or explicit resumable batch result; no skipped source facts, phantom posting, or falsely advanced checkpoint. |
| P6-35 | Report reads while a receipt/payout or adjustment commits | Header/groups/drill-down use a consistent snapshot/cutoff; no mixed-before/after residuals or financial read side effects. |
| P6-36 | Fresh/upgrade migrations and legacy imported ledger rows; independent portal/customer/supplier scopes | Compatible original records preserved, legacy uncertainty classified, no automatic historical repost/merge, no unrelated-account changes. |

### Top-level acceptance criteria

| Criterion | Required verification evidence |
| --- | --- |
| Imports preserve evidence and cannot duplicate or invent business cash | P6-01 through P6-09 and P6-32 verify ownership, source identity, provider revisions, and create-once commands. |
| Matches conserve exact amounts and exceptions remain truthful | P6-10 through P6-17 and P6-33 verify cardinality, capacities, fees/FX, statement scope, correction, and unresolved evidence. |
| Revenue, cost, and profit reconcile to approved economic facts | P6-18 through P6-22 and P6-26 verify source uniqueness, independent costs, adjustments, grouping, and principal-payment invariance. |
| AR/AP, aging, and cash measures reconcile to applications with explicit dates/currencies | P6-23 through P6-29 verify residuals, gross/net distinction, due dates, cutoffs, original rates, and forecast versus actual cash. |
| Existing callers use one truthful reporting/reconciliation contract | P6-15, P6-30, P6-31, and P6-36 verify authorization, endpoint parity, completeness, compatibility, and independent scopes. |
| Concurrency, failure, and upgrade paths preserve evidence and consistent results | Controlled real PostgreSQL P6-32 through P6-36 verify identities, capacity/state, rollback/checkpoints, snapshot reads, and migration integrity. |

Use controlled concurrent overlap/barriers rather than arbitrary sleeps. Compare row counts, economic/observation identities, source capacities, and drill-down lineage in addition to balances: offsetting duplicated postings can appear numerically correct.

If a mandatory test cannot run, record its exact command, missing prerequisite, attempted remedy, and unmet gate. Do not label a parser/unit/mock test as real provider, PostgreSQL, or production reconciliation evidence.

## 7. Deliverables and output format

Deliver six connected capabilities, extending existing modules where appropriate rather than creating six unnecessary platforms or documents:

1. **Normalized bank-evidence ingestion:** Source/account-scoped observation and revision identity, parser/provider direction/currency normalization, pending/removed handling, replay/checkpoint safety, and complete provenance for CSV/Plaid/Finicity/company imports.
2. **Business reconciliation and create-once commands:** Exact receipt/payout/other supported business links, amount-level group/capacity rules, explicit confirmation and ambiguity handling, authorized create-from-bank, and history-preserving unmatch/correction.
3. **Statement reconciliation and exception controls:** Correct account/period/currency balance checks, transaction-level unresolved items, match residuals, completeness/legacy states, and clear boundaries where full book-to-bank control is unavailable.
4. **Authoritative financial facts and metric definitions:** Shared recognized revenue/cost/operating-profit, obligation/application, actual-cash/forecast, grouping/date/currency/scope contracts with exact drill-down and no duplicated source representations.
5. **Connected reporting and caller adapters:** Corrected current financial/analytics/aging/container/company/office APIs and immediately dependent web/mobile/MCP/export/banking flows using the same contracts and explicit compatibility/semantic corrections.
6. **Banking/reporting regression and reconciliation evidence:** Focused public-workflow tests plus real PostgreSQL replay/concurrency/rollback/snapshot/migration results demonstrating G14/G16 and the prior-phase fact dependencies.

Provide actual code/schema/migration/caller changes and a Phase 6 engineering report covering verified prerequisite state, account/financial policies, implemented data and metric contracts, legacy boundaries, validation results, and Phase 7/8 handoff. Unused helpers, a MATCHED flag, or additional dashboard formulas alone cannot satisfy these deliverables.

Use these report tables:

- **Coverage:** Gap/requirement | Existing mismatch | Implemented rule | Connected providers/APIs/callers | Test IDs | Complete/partial/blocked.
- **Bank observations:** Source/account scope | Native/canonical identity | Direction/currency/date mapping | Revision/replay/cursor behavior | Ownership/provenance.
- **Matching:** Bank/business identities | Evidence and confirmation rule | Allowed cardinality | Applied/residual amount | Lifecycle/audit | Exception.
- **Metric contract:** Metric | Authoritative facts | Recognition/state/date scope | Currency/rate basis | Included/excluded/unknown | Drill-down/reconciliation.
- **Validation:** Test ID | Command/database/provider-fixture mode | Fixture | Expected | Actual | Passed/failed/blocked.
- **Handoff:** Remaining issue | Owning phase/gap | Required contract/data | Limitation or missing evidence.

Include concise Mermaid diagrams of the **implemented** bank observation -> candidate/confirmed match or authorized create-once -> business posting/application evidence flow, and the shared financial facts -> report metric/drill-down flow. Show pending/correction/exception and transaction boundaries. Do not diagram a design as working functionality when it has not been connected.

Update the phase map with real implementation/report/test links and evidence-based G14/G16 status. The final response must lead with the verified outcome, link deliverables, summarize the key cash/profit/AR/AP acceptance results, identify failed/blocked gates and completeness limits, and state whether Phase 6 is complete or partially complete. Synthetic fixtures and local data contracts are not production reconciliation or historical repair.

## 8. Quality control and self-verification

- Trace both primary gaps to all affected ingestion/matching/report consumers; a corrected isolated helper or new endpoint is insufficient if current callers bypass it.
- Verify account ownership, provider direction, original/base currencies, identity/revision scope, exact business event, match capacity, and financial audit before accepting matched status.
- Confirm matching/importing/unmatching does not create or erase cash except through the explicitly authorized supported posting/reversal commands. A feed correction must not silently rewrite confirmed business history.
- Reconcile source facts, group totals, residual AR/AP, actual cash, forecast assumptions, report summaries/details, and exception buckets independently. Numeric statement agreement or a paid label alone does not prove correct transaction classification.
- Verify principal supplier payment does not change accrued margin, unapplied credit is not revenue, vendor cost is not customer billing, and portal-only activity stays within the confirmed boundary.
- Review date/currency/status filters, historical cutoff meaning, pagination, missing schema/rates/domains, and failure completeness. Silent zero/default handling cannot substitute for known financial data.
- Confirm normal reads/previews do not post or repair financial data, authorization limits drill-down/replay scope, and changed UI/types accurately describe staging versus confirmed reconciliation.
- Run relevant Prisma/client/type/lint/regression checks, inspect the final diff for unrelated/sensitive changes, and fix caused defects. Keep performance adequate for the actual supported data set using existing query/index patterns without a speculative infrastructure rewrite.
- Check report links, diagrams, rule/test coverage, execution modes, and final claims against recorded evidence. If a real PostgreSQL gate cannot run, report the precise blocker; mock/static success does not close it.

## 9. Completion enforcement

Phase 6 is fully complete only when every mandatory applicable gate below is satisfied:

- [ ] Actual Phase 1-5 policies, schema, billing, customer receipt/refund, supplier payout, posting/identity/balance/FX/audit prerequisites are verified without invented completion or core decisions.
- [ ] G14/G16 and their fact dependencies have source-linked implementation, connected caller coverage, and direct acceptance evidence.
- [ ] CSV/Plaid/Finicity/company observations are staged with correct ownership, directions, currencies, scoped identity, provenance, revisions, and safe import progress.
- [ ] Same-source replay and evidence-backed cross-source links cannot duplicate business cash; legitimate lookalike transactions and ambiguous candidates remain correctly distinguished.
- [ ] Confirmed matching or authorized create-once uses exact business identities and capacity-conserving amounts with explicit fee/FX/cardinality rules and durable audit.
- [ ] Pending/modified/removed observations, unmatch, stale candidates, and business reversal preserve original money and surface required review/exception states.
- [ ] Statement arithmetic, unresolved transaction evidence, and actual book-to-bank/accounting scope are distinct and honestly labeled.
- [ ] Shared revenue/cost/margin/operating-profit facts remove duplicate source amounts and supplier-cost sign errors; cash settlement is not mistaken for recognized profit.
- [ ] Gross AR/AP, unapplied credit/advances, exact residuals, invoice/supplier due aging, and unknown/undated obligations reconcile to authoritative applications.
- [ ] Actual cash, forecasts, period/as-of/knowledge scopes, original/base currency rates, and included/excluded/unknown domains are explicit and consistent.
- [ ] Existing relevant APIs and immediate web/mobile/MCP/export consumers use equivalent definitions and truthful response shapes; no unreported contradictory endpoint/import bypass remains.
- [ ] Real PostgreSQL concurrency, replay, rollback/checkpoint, snapshot-read, and migration checks pass; relevant parser/regression/Prisma/client/type/lint checks also pass.
- [ ] All six capability deliverables and six top-level acceptance criteria have persistent implementation and verification evidence, with summaries reconciling to complete drill-down rather than samples.
- [ ] Documentation, legacy exceptions, report/completeness contracts, Phase 7/8 handoff, and evidence-based phase/G14/G16 status are linked from the phase map.
- [ ] No fabricated historical receipt/payout/match, production data repair, general-ledger claim beyond scope, unrelated refactor, unrequested deployment, or live money movement is included.

Continue until the authorized implementation and verification are complete. Correct failed requirements and validate the exact financial result rather than accepting a plausible badge or chart. Finish independent work when blocked, but do not bypass missing approved policies or required PostgreSQL tests. If any required gate remains unmet, report **partially complete** with exact remaining actions. A new prompt, staging row, source-level MATCHED flag, endpoint, diagram, mocked test, or deferred note does not establish that reconciliation and financial reporting are correct.
