# Phase 3 execution prompt: Canonical charges, billing, and invoice integrity

Execute Phase 3 of the JACXI Shipping financial remediation plan end to end. Implement and connect the required billing changes, verify them against financial invariants, and deliver persistent, reviewable results. Complete the implementation and validation rather than stopping at recommendations, unused helpers, interface workarounds, or another prompt.

## 1. Consolidated context and project objective

JACXI Shipping manages vehicle purchases, shipping services, dispatch/container/transit expenses, customer invoices, customer account balances, supplier payables, receipts, refunds, payouts, bank imports, and portal finance. Different modules currently represent the same economic activity independently, allowing duplicate charges, inconsistent document totals, overwritten supplier costs, and mismatches between invoices and ledger debt.

The overall project must establish a reliable, auditable system in which each financial event has a stable identity, modules agree about their obligations, and charges/payments/reversals are not duplicated. Reports must derive from consistent financial records; automation must follow the same rules as manual actions; historical repairs must be evidence-based, repeatable, and separately controlled. Fix the underlying accounting/data relationships rather than hiding discrepancies in the UI.

This prompt implements the **billing and invoice phase** of the following roadmap. It does not authorize completing all other phases or deploying production repairs.

| Phase | Work | Gap groups |
| --- | --- | --- |
| 1 | Financial rules, schema/migration coverage, and discrepancy baseline | G18, G21, G24 |
| 2 | Shared posting, FX, balances, retries, reversals, and audit foundations | G13, G15, G17, G23 |
| 3 | Canonical charges, immutable issued documents, exact source links, and independent supplier costs | G01, G05, G07, G08, G09, G10, G11, G22 |
| 4 | Customer receipts, partial settlement, refunds, allocations, and bulk financial transitions | G02, G03, G04, G06 |
| 5 | Company payouts and outstanding supplier balances | G12 |
| 6 | Bank reconciliation and consistent financial reporting | G14, G16 |
| 7 | Automation settings/jobs and web/PDF/mobile/MCP parity | G19, G20 |
| 8 | Historical reconciliation, reviewed repair batches, and rollout verification | All gaps |

Read the [financial investigation and phase map](./FINANCE_INVOICING_LEDGER_MAP.md). Its initial revision was `27aa6e4`; verify findings against the current checkout. Previous mocked source checks showed a $100 container expense producing $200 of charges, and the source showed invoice editing capable of replacing a $100 supplier cost with a $150 customer selling price. These are investigation evidence, not production exposure measurements or proof of PostgreSQL behavior.

Review actual Phase 1 and Phase 2 decisions, implementations, migration results, and tests. Phase 1 must have confirmed core accounting rules, documented field meanings, and verified migration coverage; proposed/deferred core policies cannot satisfy that prerequisite. Phase 2 must provide the implemented posting, FX, balance, identity, reversal, audit, and posting-state contracts used by this phase. The [Phase 1 prompt](./PHASE_1_FINANCE_EXECUTION_PROMPT.md) and [Phase 2 prompt](./PHASE_2_FINANCE_EXECUTION_PROMPT.md) are specifications, not evidence that either phase ran. Do not invent prerequisite completion, approved accounting policies, or existing services. Complete independent authorized work when a prerequisite is missing and record the exact dependent blocker.

Relevant environment assumptions: Next.js, TypeScript, Prisma, PostgreSQL, and Windows command/path conventions in the investigated workspace. Inspect current project instructions, installed framework documentation, package scripts, and tool availability before coding. Preserve current uncommitted work and independently changed files.

## 2. Expert role and responsibility

Act as a senior financial-systems engineer specializing in billing lifecycle design, receivable/payable integrity, source identity, Prisma/PostgreSQL constraints, transactional concurrency, and TypeScript service/API integration.

Own the complete source-to-charge-to-invoice flow and its immediate ledger relationships. Distinguish operational cost, customer selling charge, invoice document, receivable posting, receipt application, supplier liability, and cash payout. A billing record is not proof of received cash; an independently agreed supplier cost is not the same amount as the customer's selling price.

Use repository evidence, approved financial rules, and executable validation. Keep changes surgical, typed, understandable, and consistent with existing helpers. Prefer one connected implementation over a parallel framework that existing routes bypass. Do not implement a general ledger, infer legal tax obligations, or invent historical payments to make balances agree.

## 3. Phase 3 objectives, dependencies, and scope

**Objective:** Ensure every legitimate customer charge is billed once, every invoice preserves its financial meaning and source history, and customer selling amounts remain independent of supplier costs throughout creation, editing, issuance, and adjustment.

| Gap | Required Phase 3 outcome | Boundary / downstream dependency |
| --- | --- | --- |
| G01 | One economic source and allocated shipment share produces one active billable amount across every generation scope. | Historical duplicate document repair remains Phase 8. |
| G05 | Purchase charge, purchase debt, invoice line, and existing payment identity have an exact, consistent relationship under the Phase 1 purchase policy. | Full receipt allocation and purchase-invoice settlement behavior remains Phase 4; do not claim G05 closed without that verification. |
| G07 | Identify the exact charge/debt belonging to each invoice line; new/changed consumers cannot select debt only by shipment. | Integrate exact lookup where required now; full settlement/reversal execution remains Phase 4. |
| G08 | Replace raw invoice appends with lifecycle-aware, source-linked draft updates or identified post-issue adjustments. | Broader UI/send/PDF feature parity remains Phase 7. |
| G09 | Preserve issued charge amounts and review states; represent repricing/cancellation as explicit financial deltas. | A billing hold is not a cash refund or automatic supplier debt cancellation. |
| G10 | Shipment price, ownership, service type, and assignment changes produce compatible, atomic billing/ledger effects. | Do not silently move issued customer obligations or rewrite old supplier liability. |
| G11 | Selling amount, supplier amount, and supplier identity remain independent during invoice/expense edits. | Allocating actual supplier payouts remains Phase 5. |
| G22 | Allocation conserves minor units; custom allocation, tax evidence, and milestone/date eligibility are explicit. | Apply confirmed policies; do not invent tax rates or release/collection policy. |

Use the verified Phase 2 money/FX, transaction, economic/request identity, balance, posting-state, reversal, and audit foundations. Billing review, document issue, posted receivable, and received payment are distinct states. Do not turn a charge/invoice status into authority to post money, and do not artificially balance independent customer/supplier obligations. Required Phase 1 decisions include recognition of receivables, vehicle-purchase accounting, insurance value versus premium, damage obligations, currency, and billable milestones. An unresolved core policy blocks prerequisite sign-off and dependent monetary behavior, not unrelated source tracing or safe compatibility work.

Do not expand this phase into a full refund/payment engine, company payout system, bank-import matching project, financial-report redesign, or production data repair. Make minimal consumer changes necessary to preserve the new billing contract, test them, and record remaining cross-phase dependencies explicitly.

### Existing implementation to inspect

| Area | Starting points |
| --- | --- |
| Models and financial relationships | [Schema](../prisma/schema.prisma), [migrations](../prisma/migrations) |
| Charge identity and lifecycle | [Charge helpers](../src/lib/billing/shipment-charges.ts), [materialization](../src/lib/billing/container-shipment-charge-materialization.ts), [ledger backfill](../src/lib/billing/shipment-charge-backfill.ts) |
| Charge management | [Shipment charge API](../src/app/api/shipments/[id]/charges/route.ts), [individual charge API](../src/app/api/shipments/[id]/charges/[chargeId]/route.ts) |
| Invoices and generation | [Generation API](../src/app/api/invoices/generate/route.ts), [invoice mutations](../src/app/api/invoices/[id]/route.ts), [legacy append helper](../src/lib/shipment-invoice.ts), [status rules](../src/lib/billing/invoice-status.ts) |
| Legacy matching and supplier links | [Invoice-ledger matching](../src/lib/invoice-ledger-sync.ts), [company links](../src/lib/company-ledger-links.ts) |
| Shared allocation and pricing | [Expense allocation](../src/lib/expense-allocation.ts), [price-list lifecycle](../src/lib/shipment-price-list-lifecycle.ts), [tax utilities](../src/lib/financial/tax.ts) |
| Shipment lifecycle and purchase debt | [Shipment creation](../src/app/api/shipments/route.ts), [shipment updates](../src/app/api/shipments/[id]/route.ts), [purchase-price posting](../src/lib/shipment-purchase-price.ts) |
| Operational expense and damage callers | [Shipment expense](../src/app/api/ledger/expense/route.ts), [dispatch expense](../src/app/api/dispatches/[id]/expenses/route.ts), [container expense](../src/app/api/containers/[id]/expenses/route.ts), [transit expense](../src/app/api/transits/[id]/expenses/route.ts), [damage posting](../src/app/api/containers/[id]/damages/route.ts) |
| Other generation/posting paths | [Auto-invoice service](../src/lib/services/auto-invoice.ts), [MCP provider](../mcps/jacxishipping/src/data-provider.ts), [billing tab](../src/components/shipments/ShipmentBillingTab.tsx) |
| Consumers and validation | [Payment route](../src/app/api/ledger/payment/route.ts), [official PDF](../src/app/api/invoices/[id]/pdf/route.tsx), [charge tests](../src/lib/billing/shipment-charges.test.ts), [allocation tests](../src/lib/expense-allocation.test.ts), [invoice tests](../src/lib/shipment-invoice.test.ts), [package scripts](../package.json) |

These are starting points, not an exhaustive list. Find direct callers before changing contracts; do not assume a helper is used just because it exists.

## 4. Detailed implementation requirements

### A. Canonical economic identity and source ownership

- Establish one stable identity for each economic charge source, allocated shipment share, and material revision. Distinguish source identity from a generated ledger-row ID that may change when a legacy expense is replaced.
- Prevent a container expense's ledger allocation and aggregate container-allocation charge from both becoming billable. Choose and connect one canonical path; preserve operational provenance and independently recorded supplier cost.
- Cover purchase price, primary shipping fare, price-list dispatch/shipping components, insurance premium, dispatch/transit/container expense shares, manual charges, and damage/credit adjustments. Avoid duplicating field-derived shipping charges when price-list components already represent that service.
- Use exact source relationships; amount/description/VIN text alone must not authorize linking, deleting, settling, or changing a financial entry. Identical-looking legitimate charges may coexist.
- Enforce identity with compatible database constraints or transactional claims as appropriate. A find-then-create check or in-memory map is not sufficient under concurrency. Null manual-source IDs must not collapse unrelated manual charges.
- Repeated unchanged materialization must preserve financial identities and review notes without changing amounts, reopening settled state, or creating misleading audit events. Material changes must create intentional, auditable transitions.
- Separate a request replay key from the economic source/allocation/revision identity. A new request key, generation scope, or caller must not allow the same economic revision to be billed twice. Reuse of a key with a different material payload must return an explicit conflict according to the Phase 2 contract.
- Detect legacy duplicates and ambiguous links before constraint enforcement. Preserve issued history and report exceptions; do not merge/delete old billed facts merely to make a unique index succeed.

### B. Exact charge, ledger, and invoice relationships

- Preserve explicit relationships between source allocation, charge, customer debt, optional supplier cost, invoice line, and adjustment ancestry. Reuse existing fields such as the invoice line's charge link when their semantics are correct.
- Validate agreement among customer, shipment, currency, source, and document scope. Reject foreign, missing, ambiguous, or stale links explicitly; do not silently continue an invalid requested line mutation.
- Replace unsafe description matching in changed paths. A legacy display/diagnostic fallback may identify a reconciliation candidate, but must not become authority for a monetary mutation.
- Shipment-scoped and container-scoped generation share one charge pool. Prevent overlap between those scopes, intake-created invoices, and automated generation; do not assume that checking for an existing invoice in only one scope prevents duplicate billing.
- Preserve prior issued line ancestry when a charge is legitimately rebilled after a documented reversal. Do not apply a blanket uniqueness rule that prevents retaining historical lines or valid adjustment chains. State exactly what active economic uniqueness means.
- Provide exact eligible debt lookups for settlement consumers. Paying or inspecting invoice A must not retag invoice B's expense merely because both involve the same shipment.
- For every billed line, state whether customer debt was already posted at an earlier recognition point or must be posted by issuance. Reuse/link the existing obligation or create it exactly once at the confirmed point; neither missing debt nor duplicate debt can be hidden by a correct invoice total.

### C. Draft generation, refresh, and arithmetic

- Define mutable versus issued documents from the financial contract and existing issue semantics. Do not assume every PENDING document is freely replaceable if it has already been delivered, posted, or received applications.
- Use one source-linked materialization path for eligible draft lines. Update existing drafts deterministically; retire raw append logic or adapt it to this path without disabling supported expense creation.
- Calculate quantity, unit amount, line amount, subtotal, discount, tax, total, applied amount, and remaining amount consistently under the Phase 2 money contract. Reject contradictory explicit amounts or apply one documented precedence rule; preserve valid zero and negative adjustments.
- Update related amounts and line/charge linkage in one transaction. Draft refresh must not fabricate receipt amounts, erase actual applications, change status to paid from arithmetic alone, or silently reset approved tax/discount/due-date choices.
- Handle a refreshed amount below existing applications explicitly. Retain evidence and require the supported credit/reapplication workflow; do not discard over-applied value with a clamp or negative-balance fallback.
- Remove a draft only under an explicit rule proving it is unissued and has no financial applications or posted obligations requiring preservation. An empty eligible selection must return a defined no-op/result, not erase an issued document.
- Generate invoice numbers with database uniqueness and bounded, valid transaction-level retries. Do not continue writing inside an aborted PostgreSQL transaction after a uniqueness error.
- For requests generating several customer documents, define the transaction boundary explicitly. Each committed document must have its complete line/charge/required-debt/audit set. If independent customer groups may commit separately, return an explicit per-group outcome and resumable replay identity; do not report the whole request as failed or complete while hiding partial commits.

### D. Issued snapshots and post-issue changes

- Preserve issued lines, customer identity, economic amounts, tax/discount calculation evidence, currency/rate snapshot, and document ancestry. Metadata changes that do not alter obligations must follow an explicit allowed-field policy.
- For a new charge after issue, create a supplement; for an agreed reduction, create a traceable credit adjustment. Link the affected original document/line/source and the reason rather than relying only on an invoice number in notes.
- Compute deltas from the previously recognized amount plus already recorded adjustments. An issued $100 charge changed to $120 creates $20 additional billing; changing it again to $130 creates another $10, not another $30. Repeating the same change creates no new delta.
- Preserve signed credit-document arithmetic; do not turn a negative document into positive debt or count a price credit as cash received/refunded. Full cash refund/application execution remains Phase 4.
- An operational expense edit/removal after issue must not delete original billed debt or silently release it for a second full charge. Preserve the original snapshot and create the appropriate adjustment under the confirmed recognition policy.
- Return stable, persisted monetary values to changed readers. Do not hide stored billed lines because a current ledger description no longer matches. Update directly affected display/PDF contracts only as needed for integrity; leave unrelated visual redesign to Phase 7.

### E. Charge approval, dispute, void, and eligibility

- Define allowed transitions and separate review status, billing eligibility, invoice issuance, receivable recognition, and payment settlement. A disputed charge is not automatically cancelled debt; voiding a draft charge is not necessarily a customer cash refund.
- Preserve manual disputes, pending approvals, and explicit voids during re-materialization. Restoring a charge requires an intentional transition with correct lineage; automatic source synchronization must not reapprove it.
- If an approved or restored charge creates new financial exposure, update billing readiness consistently with open obligations without manufacturing a paid/unpaid result from a single flag. Apply only approved collection/reopening rules.
- Select charges using customer/shipment scope, approval, active lineage, unbilled economic amount, valid currency, and agreed milestone/billable-date readiness. Future-dated or blocked charges must not be billed early solely because they are approved.
- Distinguish system-owned and manually maintained fields, including notes, approval identity, effective dates, and source pricing. Do not overwrite review evidence on an unchanged sync.
- Expose blocked, disputed, already billed, not-yet-due, and unresolved legacy conditions explicitly to callers using repository-standard response/error patterns.

Document at least these lifecycle cases and connect each to the Phase 2 posting contract:

| Current condition | Supported action | Required invariant |
| --- | --- | --- |
| Eligible, unissued, unbilled charge | Materialize or refresh draft | One identified economic amount; required debt is linked or posted only at its confirmed recognition point. |
| Charge under review, disputed, explicitly voided, or not yet due | Sync source or request generation | Preserve the review/hold state and return its exclusion reason; do not automatically approve, cancel debt, or record payment. |
| Draft changes before issue with no incompatible applications | Refresh/recalculate | Exact links and all totals update atomically; independent supplier cost is unchanged. |
| Draft refresh races invoice issue or application changes | Transactionally validate/version the operation | One consistent lifecycle result or explicit conflict; a stale draft write cannot mutate a newly issued document. |
| Already issued charge/document | Add, reprice, remove, or correct | Preserve the original financial snapshot and create only the identified supplement/credit/reversal effect permitted by policy. |
| Issued/paid document with existing cash applications | Request a billing adjustment | Preserve actual receipt/application evidence; route any required application/refund work to the supported Phase 4 command, not a status-only update. |
| System re-materialization or request replay | Revisit an unchanged source/revision | Stable identities, amounts, prior transitions, and committed outcomes; no new debt, duplicate document, or fake financial audit event. |

The lifecycle table is a contract, not an instruction to add status enums unnecessarily. Specify the actual fields, guards, permitted actors, state checks, and exact command for each implemented transition. Record blocked transitions with their consumer-facing error and owning later phase.

### F. Shipment edits, purchase debt, and supplier independence

- Treat intake plus its immediately required purchase-debt/charge/document creation as one financial operation under the Phase 1 recognition rule. No successful shipment creation may leave a required purchase obligation missing after a later failed write.
- Purchase invoice representation must link the original purchase obligation exactly once. Generating or refreshing the invoice must not add purchase debt again, and an existing purchase receipt must retain its identity. Specify the interface Phase 4 must use to settle those exact purchase lines.
- Differentiate editable unissued financial facts from issued or paid obligations. Apply price/service/ownership corrections through the supported adjustment/reassignment model; changing shipment ownership must not silently transfer an old invoice's debtor.
- Review dedicated assignment/handoff routes and direct shipment updates so equivalent actions apply the same pricing contract. Retain historical allocation and supplier provenance when a shipment moves containers, dispatches, or transit events.
- Keep customer selling amount, supplier amount, and supplier company separate. A selling-price edit must not update/create a company credit for that same amount unless an explicit authorized supplier-cost change was requested.
- Resolve supplier from the actual expense/assignment source, not an unrelated current container fallback. An expense with no supplier recovery must not gain one because its invoice line was edited.
- Honor zero supplier cost, optional customer-only adjustments, and separate supplier damage recovery. Apply the confirmed insurance-premium and damage policy; do not bill insured vehicle value as premium by assumption.
- Do not preserve linked identity by deleting/recreating posted ledger facts. Use Phase 2 reversals/adjustments when obligations have been posted.

### G. Allocation, currencies, tax, and calculation evidence

- Use one cent/minor-unit-conserving allocator across operational posting and billing. Equal, weight-based, value-based, and supported custom allocations must sum to the exact source amount in that currency.
- Specify stable residual distribution, deterministic input ordering, zero/missing metric handling, invalid negative metrics, rounding, and eligible shipment membership. Do not silently turn unsupported custom allocation into equal splitting.
- Freeze the allocation basis used by issued lines. Adding/removing a shipment or changing weight/value later must produce deliberate adjustments, not silently redistribute already billed expenses.
- Group compatible currencies or convert using the approved captured-rate contract before combining amounts. Do not sum different currencies and then label the result with the first charge's currency; preserve original/base evidence for source costs and customer charges.
- Apply tax/exemption rules confirmed in Phase 1 and preserve the relevant rate, basis, jurisdiction/policy reference, and effective evidence. Do not infer legal rates or treat missing tax configuration as an automatically approved zero rate.
- Keep line signs, invoice discounts, compensation credits, and tax effects consistent. A damage ledger credit plus a negative invoice line must represent the same intended compensation, not grant it twice.
- Validate dates/time-zone policy and effective pricing versions. A time-of-day, missing rate, or later policy update must not silently alter an issued document's financial snapshot.

### H. Constraints and scope protection

- Reuse verified Phase 2 transaction, identity, money, balance, and mandatory audit operations. Make source/charge/line/obligation changes atomic; send external notifications only after commit without duplicating them on replay.
- Keep authorization and customer/company boundaries intact in every changed route/caller. Preserve true actor identity, validation/localization conventions, public response shapes, and supported optional inputs.
- Use additive compatible schema changes and inspect existing duplicates before enforcing constraints. Preserve applied migration history and original financial records.
- Do not run schema push, forced reset, bulk invoice regeneration, or production repairs to satisfy tests. Use isolated synthetic PostgreSQL fixtures and verify the writable test target before applying migrations.
- Preserve unrelated worktree changes. Keep credentials and personal/financial data out of logs, reports, and external systems. Do not commit or deploy unless separately requested.
- Restore existing dependencies after a selected validation fails because tools are missing. Prefer the existing runners and focused tests over a new framework or unrelated refactor.
- Ask for a missing business decision only when a necessary dependent action would change monetary obligations; otherwise continue independent authorized work. Record unconfirmed interpretations rather than treating them as approved.

## 5. End-to-end execution framework

### Step A - Verify inputs and trace current behavior

1. Read current repository instructions, the phase map, actual Phase 1/2 results, relevant source/schema/migrations, and focused tests.
2. Build a gap-to-caller matrix for all eight Phase 3 groups. Trace intake, direct expenses, operational expenses, price-list assignment, manual billing, generation, auto-generation, invoice editing, and MCP posting.
3. Establish which economic amounts already exist as ledger debt, charges, raw invoice lines, and supplier credits. Map each source's recognition/identity contract and lifecycle owner; reproduce the duplicate-source and cost-overwrite cases before modifying behavior.
4. Record prerequisite/policy blockers, source ambiguities, and the smallest connected change set. Do not assume investigation-era behavior still exists unchanged.

### Step B - Define identity, lifecycle, and compatibility

1. Specify canonical source/allocation/revision identity and exact document/debt relationships using existing concepts where possible.
2. Define draft versus issued mutation rules, adjustment ancestry, review-state transitions, purchase policy integration, and allocation/currency/tax eligibility.
3. Prepare only the necessary compatible schema changes. Classify existing ambiguous/duplicate facts for Phase 8 rather than rewriting historical money.
4. Design deterministic generation claims across shipment/container/intake/automatic scopes, including different-key source replay, issue-versus-refresh races, concurrent document-number allocation, and explicit multi-customer partial-result boundaries.

### Step C - Implement canonical sources and draft generation

1. Connect operational and manual posting paths to one authoritative charge materialization rule; eliminate duplicate container and price-list representations.
2. Replace unsafe raw appends/description-driven mutations with exact source-linked updates. Preserve independent supplier amounts and companies.
3. Implement deterministic draft refresh and cent-conserving allocation with synchronized totals, tax/discount evidence, application preservation, and valid no-op behavior.
4. Update immediate callers consistently; do not leave the previous invoice-writing path bypassing the correction.

### Step D - Implement issued adjustments and safe operational edits

1. Preserve issued snapshots and record new supplements/credits from net recognized amounts and prior deltas.
2. Implement source change/removal, dispute/restore, purchase/service change, ownership correction, and assignment changes within their confirmed lifecycle rules.
3. Connect exact debt lookup to required consumers so newly linked invoice operations cannot retag unrelated shipment expenses. Preserve the Phase 4/5 settlement boundary explicitly.
4. Persist source/charge/invoice/audit/required ledger changes atomically and keep true actor and pricing provenance.

### Step E - Verify the public workflows

1. Run focused unit/regression checks for source choice, signed math, allocation, and lifecycle rules.
2. Run real PostgreSQL integration tests for uniqueness, mixed-scope generation, concurrency, transaction rollback, and compatible migrations.
3. Test complete route/service/caller workflows, not only extracted helpers. Check immediate invoice/ledger/supplier effects and unrelated-account isolation.
4. Verify changed invoice reads and PDF data retain the issued snapshot; do not conflate a billing document update with received cash.
5. Run relevant Prisma/client, lint, type, and existing regression checks. Inspect test scripts before choosing selectors and broaden only for affected failures/dependencies.

### Step F - Self-review and handoff

Review the diff against every Phase 3 requirement, inspect remaining duplicate/legacy paths, fix caused defects, and rerun affected checks. Persist contracts, evidence, limitations, and exact Phase 4/5 integration prerequisites. Update the phase map to reflect verified implementation, not merely created documentation.

## 6. Edge cases and measurable acceptance tests

Implement focused tests for changed behavior using existing runners. The following matrix defines outcomes; consolidate fixtures where appropriate without replacing meaningful business tests with constants or implementation mirrors.

| ID | Scenario | Required outcome |
| --- | --- | --- |
| P3-01 | One $100 container expense represented by operational expense and ledger allocation | Exactly $100 total active billable amount; source provenance preserved; no second aggregate charge. |
| P3-02 | Split $100 among three eligible customers/shipments | Allocations total $100 exactly with deterministic residual assignment; operational and invoice shares agree. |
| P3-03 | Weight/value/custom allocation with missing, zero, negative, or reordered metrics | Explicit supported behavior; no silent custom-to-equal fallback; stable totals and residual recipients. |
| P3-04 | Repeat unchanged materialization/generation | Same economic identities and amounts; no extra invoice/charge/adjustment or false review/audit transition. |
| P3-05 | Two workers materialize the same source simultaneously | Database-backed uniqueness/claiming prevents duplicate active economic charges. |
| P3-06 | Concurrent shipment and container generation, including an intake-created invoice | No overlapping billing or orphaned links; existing unrelated customer/scope lines remain intact. |
| P3-07 | Eligible charges in USD and AED | Valid compatible grouping or captured conversion; no raw mixed-currency sum or first-currency relabeling. |
| P3-08 | Price-list dispatch/shipping components plus shipment price and legacy fare evidence | One intended service amount under the pricing contract, with component provenance and no extra primary-fare charge. |
| P3-09 | Refresh an unissued $100 draft to $120, then repeat | Correct persisted lines/totals/remaining once; intentional tax/discount choices and real applications preserved. |
| P3-10 | Refresh below existing applied amount, or select no eligible charges | Explicit supported credit/conflict/no-op outcome; no lost credit, invented payment, or improper deletion. |
| P3-11 | Existing append/edit callers target sent/overdue/paid/void/refunded documents | Issued monetary snapshots remain stable; authorized change becomes a linked adjustment or explicit failure. |
| P3-12 | Issued $100 changes to $120, then $130, then repeats | Original $100 retained; identified deltas $20 and $10; no duplicate or cumulative overcharge. |
| P3-13 | Issued $100 reduces to $80, then repeats or changes again | Credit ancestry and signed amounts reconcile to the new agreed obligation; prior credits are not reapplied. |
| P3-14 | Positive and negative changes net to zero | All required adjustment identities retained or explicitly netted by policy; no erased obligation or fabricated cash. |
| P3-15 | Operational source is removed or reassigned after issue | Historical document/source evidence retained; explicit adjustment policy applied without full rebilling or debt deletion. |
| P3-16 | Disputed, pending-review, manually voided, and restored charges | No implicit reapproval; only eligible intentional transitions bill; billing hold and debt cancellation remain distinct. |
| P3-17 | Customer charge $150, supplier cost $100; edit selling amount | Supplier cost stays $100 and supplier company remains correct unless separately authorized; no fabricated recovery. |
| P3-18 | Two same-description/same-amount charges, or two invoices on one shipment | Exact links select only the intended charge/debt; invoice A cannot mutate or retag invoice B's expense. |
| P3-19 | Purchase-and-shipping invoice with existing purchase debt and receipt | Purchase billed/represented once; no extra debt or received cash; exact identity available for Phase 4 applications. |
| P3-20 | Change owner, purchase price, service type, or operational assignment | Atomic documented adjustment/reassignment; old issued debtor and supplier provenance not silently moved. |
| P3-21 | Inject failure during intake/debt, charge claim, line write, totals, or mandatory audit | Entire required financial operation rolls back; no orphaned charge, missing required debt, or partial success. |
| P3-22 | Insured value $10,000 with separately confirmed premium $100; damage compensation | Only agreed premium/compensation enters billing; insured value is not mistaken for premium; compensation not granted twice. |
| P3-23 | Taxable/exempt/credit cases and future/not-yet-reached billable milestone | Approved tax snapshot/rounding retained; ineligible charges stay unbilled; unresolved policy is explicit. |
| P3-24 | Missing/foreign/stale links or unauthorized customer/company target | Explicit validation/access failure; no skipped requested mutation or cross-account monetary change. |
| P3-25 | Concurrent invoice numbers, unique conflict, and retry after rollback | Unique committed document identities; bounded valid retries; no writes through an aborted transaction. |
| P3-26 | Invoice detail/list/PDF data after ledger description/source changes | Issued financial lines/totals remain the stored snapshot; diagnostics do not hide billed amounts. |
| P3-27 | Null-source manual charges, legitimate duplicates in appearance, and legacy ambiguous rows | Legitimate new charges preserved; uncertain historical candidates classified rather than silently merged. |
| P3-28 | Fresh/upgrade migrations with historical invoice lines and active-source constraints | Compatible schema; original records/links preserved; deferred cleanup documented; no invented financial backfill. |
| P3-29 | Same economic revision regenerated with a different request key or caller; same key with conflicting payload | No additional billable/debt effect from a new transport identity; conflicting key reuse returns an explicit error without another posting. |
| P3-30 | Draft refresh races issuance, another refresh, or application changes | Valid transaction/version boundary produces one consistent result or conflict; no stale overwrite of issued amounts or actual applications. |
| P3-31 | Multi-customer generation fails on one group, then retries | Each committed group is internally complete; documented all-or-nothing or per-group outcomes are truthful; retry creates no duplicate document/debt and can finish eligible remaining work. |
| P3-32 | Intake/automatic generation sees CASH or shipment COMPLETED without receipt evidence | No invented cash/application or paid status; billability and receivable recognition follow confirmed rules while actual settlement remains attributable to a receipt/credit command. |
| P3-33 | Explicit supplier-cost-only edit versus customer-price-only edit | Only the authorized side changes; unchanged obligations, counterparty, source lineage, and margin inputs remain intact. |

Top-level acceptance criteria must have direct evidence:

| Acceptance criterion | Required verification evidence |
| --- | --- |
| Each economic amount is billed once across callers and scopes | P3-01, P3-04 through P3-08, P3-27, and P3-29 prove canonical identity and preserve legitimate separate charges. |
| Invoice arithmetic and allocation reconcile to source obligations | P3-02, P3-03, P3-09, P3-10, P3-19, and P3-23 verify exact line/tax/discount/remaining/source amounts without invented payments. |
| Issued documents remain stable and changes create only correct net adjustments | P3-11 through P3-16 and P3-26 verify signed deltas, history, eligibility, and immutable displayed financial facts. |
| Invoice lines identify exact customer debt and related source facts | P3-18 through P3-21 and P3-24 verify links and account isolation; any remaining Phase 4 application dependency is reported separately. |
| Supplier price and counterparty remain independent of customer pricing | P3-17 and P3-33 verify amount and party behavior, including zero-cost/customer-only cases. |
| Operational changes preserve ownership, recognition, and payment evidence | P3-15, P3-19 through P3-23, and P3-32 verify required obligations and prohibit fabricated cash or transferred historical debt. |
| Retries, concurrent changes, and failures cannot corrupt billing records | Real PostgreSQL P3-05, P3-06, P3-21, P3-25, and P3-28 through P3-31 verify complete transactions, uniqueness, state guards, and truthful outcomes. |

Concurrency checks must use real PostgreSQL and controlled overlapping execution, not sequential mocks or arbitrary sleeps. Compare row counts, source identities, adjustment lineage, invoices, ledger effects, and supplier costs as well as final totals: duplicate positive/negative postings can cancel numerically while still being wrong.

Use representative partial payments and settled documents as compatibility fixtures, but do not call Phase 4 refund/settlement behavior fixed because Phase 3 linking tests pass. Negative credit documents, non-USD minor units, backdated source changes, missing legacy metadata, and partially migrated datasets must have explicit outcomes.

## 7. Deliverable specifications and output structure

Deliver these six connected capabilities, reusing existing modules where suitable rather than creating six unnecessary services or documents:

1. **Canonical charge generation service:** One authoritative economic source/allocation/revision contract used by shipment, operational-expense, intake, manual, and automated billing paths, with replay/concurrency protection and legacy exception handling.
2. **Invoice lifecycle and adjustment service:** Deterministic draft refresh, protected issue snapshots, synchronized signed arithmetic, and linked supplemental/credit adjustments, with explicit per-customer transaction/outcome semantics.
3. **Source-to-ledger traceability model:** Exact source/charge/invoice-line/customer-debt and optional supplier-cost links, validated ownership/currency scope, and an executable lookup contract for Phase 4/5 consumers. A diagram alone does not satisfy this deliverable.
4. **Allocation and billing-eligibility controls:** Shared minor-unit-conserving allocation, explicit custom behavior, approved tax/currency/insurance/damage calculation evidence, and enforced review/milestone/billable-date rules.
5. **Supplier-cost separation controls:** Independent customer/supplier amounts and counterparties across edits, reassignment, operational source changes, and billing adjustments, using actual authorized changes rather than inferred equal prices.
6. **Billing regression and reconciliation evidence:** Focused public-workflow tests plus real PostgreSQL integration/concurrency/migration results proving billed amounts, source debt, independent costs, document history, retries, and failure outcomes.

Provide the connected code/schema/migration/caller changes and a Phase 3 engineering report covering all six capabilities, verified prerequisites, lifecycle/identity contracts, compatibility exceptions, and exact downstream handoff. Retire or safely adapt the replaced legacy writers; unused helpers and document-only specifications cannot satisfy implementation deliverables.

Record sanitized expected/actual verification results and exact commands, keeping temporary logs and credentials out of the repository. Update the phase map to link implementation, report, and tests and to distinguish completed, partial, deferred, or blocked requirements. Preserve gap IDs; do not mark G05/G07 or another cross-phase gap closed solely because its Phase 3 relationship model is available.

Use these report tables:

- **Coverage:** Gap/requirement | Previous behavior | Implemented rule | Connected callers | Acceptance tests | Status/dependency.
- **Economic identity:** Source | Allocation/revision key | Customer-debt link | Supplier-cost link | Active uniqueness | Legacy handling.
- **Lifecycle:** Current state | Requested change | Allowed command | Invoice effect | Ledger/supplier effect | Audit evidence.
- **Generation outcomes:** Request/economic identity | Customer/scope/currency group | Transaction boundary | Committed/no-op/conflict/failed | Document/debt identities | Retry behavior.
- **Validation:** Test ID | Command/database mode | Fixture | Expected | Actual | Passed/failed/blocked.
- **Handoff:** Remaining issue | Owning phase | Why incomplete/outside scope | Exact interface, decision, or test required.

Include a concise Mermaid diagram of the **implemented** source -> canonical allocation/charge -> eligibility -> draft/issue -> supplement/credit flow, with exact customer-debt and independent supplier-cost links. Show retry/rollback boundaries. Do not present an aspirational design as working code.

The final response must lead with the verified outcome, link deliverables, summarize important financial test results, state remaining blockers/cross-phase gaps, and explicitly identify whether Phase 3 is complete or partially complete. Do not claim deployment or historical repair if only local code and synthetic fixtures changed.

## 8. Quality assurance and self-verification standards

- Map all eight Phase 3 gap groups to source changes, connected callers, and measurable acceptance checks. Distinguish foundation/linkage completion from full end-to-end settlement closure.
- Verify every economic amount is represented once, every financial mutation targets exact identities, and preserved issued snapshots reconcile with documented deltas.
- Confirm customer selling-price edits leave supplier cost and party unchanged. Verify purchase/debt/credit relationships without inventing receipts or merging customer and supplier semantics.
- Test the exact total/shape/identity requirement, not a proxy such as whether an endpoint returns 200 or a helper was called.
- Inspect failure paths: invalid links, absent configuration, blocked eligibility, missing currency evidence, prior payments, legacy drift, concurrent claims, and audit failure must not become success-shaped fallbacks.
- Ensure no new read operation silently posts/reprices financial facts; retain any explicitly invoked materialization workflow through a clear, tested command boundary.
- Verify source-backed charge identity survives supported edits and repeated generation; audit logs show genuine changes and original actor/source evidence.
- Run relevant type/lint/client/regression checks and inspect the final diff. Do not fix unrelated pre-existing issues or introduce speculative tables, broad casts, duplicate helpers, or unrelated UI changes.
- Validate report links, diagrams, gap coverage, tests, and claims. Record exact missing prerequisites and attempted remedies for any unavailable check; never substitute mock success for a required PostgreSQL result.

## 9. Completion enforcement

Phase 3 is fully complete only when every mandatory applicable gate below is satisfied:

- [ ] Actual Phase 1/2 prerequisites and policies are verified; unresolved decisions have explicit dependent blockers.
- [ ] No proposed/deferred core accounting rule is treated as approved, and the implemented Phase 2 posting-state/economic-identity contract is reused without merging customer/supplier obligations.
- [ ] G01/G05/G07/G08/G09/G10/G11/G22 each have traceable implementation, validation, and honest cross-phase closure status.
- [ ] Each new/changed economic source/allocation produces one intended active billable amount across intake, manual, shipment, container, and automatic scopes.
- [ ] Exact source/charge/invoice/debt links replace unsafe description-driven mutations in the affected workflows.
- [ ] Draft generation/refresh conserves amounts, updates all related totals, preserves real applications, and handles no-op/over-applied cases explicitly.
- [ ] Issued documents and settled charge amounts remain stable; repeated post-issue changes create only the correct identified net deltas.
- [ ] Purchase, insured-value/premium, damage, allocation, currency, tax, and milestone rules follow confirmed policies with retained evidence.
- [ ] Shipment/owner/service/assignment changes preserve or explicitly adjust prior customer and supplier obligations atomically.
- [ ] Customer selling amounts, supplier amounts, and supplier identities remain independent across every changed editing path.
- [ ] Concurrent/replayed operations and injected failures preserve source uniqueness, document lineage, audit integrity, and rollback guarantees on PostgreSQL.
- [ ] Issue-versus-refresh/application races and multi-customer failures have defined, verified transaction boundaries and truthful resumable outcomes; transport-key changes cannot duplicate an economic revision.
- [ ] Public callers use the corrected implementation, including relevant alternate/MCP paths; no bypass remains unreported.
- [ ] Relevant regression, integration, concurrency, migration, Prisma/client, lint, and type checks pass for the affected scope.
- [ ] Documentation, compatibility limitations, validation evidence, and Phase 4/5 handoff are persistent and linked from the phase map.
- [ ] All six capability deliverables are implemented and connected, and each of the seven top-level acceptance criteria has direct passing evidence within scope.
- [ ] No historical monetary rewrite, fabricated cash, unrelated refactor, unrequested deployment, or unsupported completion claim is included.

Continue until the authorized implementation and verification are complete. Fix failed acceptance checks and retest rather than settling for the first plausible result. Finish independent work when a prerequisite is blocked, but never bypass an unapproved business decision or mandatory database test. If any required gate remains unmet, report **partially complete** with exact remaining actions. A prompt, design, guard-only workaround, mocked test, or deferred note is not evidence that the associated financial gap has been resolved.
