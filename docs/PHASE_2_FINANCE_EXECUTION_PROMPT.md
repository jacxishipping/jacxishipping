# Phase 2 execution prompt: Shared posting, currency, balances, retries, and audit integrity

Execute Phase 2 of the JACXI Shipping finance remediation plan end to end. Implement the shared accounting foundations, integrate the affected existing paths, validate actual behavior, and deliver persistent results. Do not stop at analysis, an architecture proposal, unused helpers, or another prompt.

## 1. Context, purpose, and assumptions

JACXI Shipping manages customer vehicle purchases and shipping services, invoices, customer account entries, supplier/company account entries, receipts, transfers, bank imports, and portal-only accounts. Multiple paths currently calculate balances or post financial facts differently. The objective is to establish a consistent accounting engine: standardized posting, FX calculations, authoritative balances, durable request identity, auditable reversals, and concurrency-safe state transitions. These foundations must become consistent before later phases rebuild billing, customer settlement, supplier settlement, and reporting.

Read the [financial investigation and phased plan](./FINANCE_INVOICING_LEDGER_MAP.md), including the gap register, financial invariants, Phase 2 scope, and existing verification limitations. Findings were initially recorded against revision `27aa6e4`; verify them against the current checkout.

Phase 2 primarily addresses:

- **G13:** Inconsistent FX direction, precision, original/base amounts, and missing-rate behavior.
- **G15:** Different balance rules across mutations, summaries, exports, and financial views.
- **G17:** Incomplete replay, request identity, concurrent posting, and conflict handling.
- **G23:** Mutable/deleted financial history, non-atomic audit persistence, and duplicated caller-specific posting logic.

Source-level examples previously reproduced with mocked adapters include AED 367.25 becoming USD 1,360.19 instead of USD 100, and a customer balance expected to be $75 becoming $50 after deletion recalculation. These demonstrate defects, not completed fixes or live PostgreSQL validation.

**Prerequisite:** Verify the actual Phase 1 policy specification, field dictionary, decision register, schema/migration results, and baseline artifacts. Core accounting rules must be confirmed without unresolved ambiguity; a proposed/deferred core policy is not an approved posting contract. The [Phase 1 prompt](./PHASE_1_FINANCE_EXECUTION_PROMPT.md) is an execution specification, not evidence that Phase 1 ran. No phase may be treated as complete because its prompt exists. If a required prerequisite is absent, identify the exact blocker, finish independent authorized work, and do not invent accounting decisions or claim a fully completed Phase 2.

Relevant existing components include:

| Area | Starting points |
| --- | --- |
| Financial contract and schema | [Investigation](./FINANCE_INVOICING_LEDGER_MAP.md), [schema](../prisma/schema.prisma), [migrations](../prisma/migrations) |
| Customer/company balance calculation | [Customer helper](../src/lib/user-ledger.ts), [company helper](../src/lib/company-ledger.ts), [bank-import exclusions](../src/lib/financial/bankImportSources.ts) |
| Currency and money | [FX snapshot](../src/lib/financial/fx-snapshot.ts), [currency utilities](../src/lib/financial/currency.ts), [money helpers](../src/lib/financial/money.ts) |
| Customer posting, mutation, and summaries | [Ledger route](../src/app/api/ledger/route.ts), [entry mutation](../src/app/api/ledger/[id]/route.ts), [summary](../src/app/api/ledger/summary/route.ts) |
| Statements and exports | [CSV export](../src/app/api/ledger/export/route.ts), [Excel export](../src/app/api/ledger/export-excel/route.ts), [PDF export](../src/app/api/ledger/export-pdf/route.ts) |
| Receipts and replay | [Payment route](../src/app/api/ledger/payment/route.ts), [existing payment-key migration](../prisma/migrations/20260911000000_phase1_payment_invoice_fk_and_reconciliation/migration.sql) |
| Supplier posting and mutation | [Company ledger](../src/app/api/finance/companies/[id]/ledger/route.ts), [company entry mutation](../src/app/api/finance/companies/ledger/[entryId]/route.ts) |
| Transfers and financial audit | [Transfer implementation](../src/lib/ledger-transfer.ts), [audit helper](../src/lib/audit.ts), [entity audit helpers](../src/lib/entity-audit-history.ts) |
| Alternate callers and tests | [MCP provider](../mcps/jacxishipping/src/data-provider.ts), [ledger tests](../src/lib/financial-gaps-resolution.test.ts), [transfer tests](../src/lib/ledger-transfer.test.ts), [package scripts](../package.json) |

Inspect directly related callers before changing helper semantics. Reuse existing patterns; keep the implementation smaller than a new general accounting framework.

## 2. Advanced role and responsibilities

Act as a senior financial-platform engineer specializing in TypeScript, Prisma, PostgreSQL transactions, monetary calculations, deterministic ledger projection, and auditable business operations.

Own correctness across database constraints, transaction boundaries, API behavior, and supported callers. Preserve customer versus supplier accounting distinctions, maintain compatibility deliberately, and explain how tests establish the financial outcome.

Separate a confirmed business rule from a recommendation; a receipt from an invoice charge; a reversal from a cash refund; and a ledger allocation marker from a real financial posting. Do not create fictitious cash or rewrite historical obligations to make totals agree.

## 3. Specific objectives and scope

Deliver the following connected outcomes:

1. One documented currency/money contract used by new or corrected posting paths, including accurate FX snapshots.
2. One deterministic inclusion/sign/order policy for customer and company balances, reused by affected writes and reads.
3. Atomic financial commands that persist entries, required linked records, balance updates, and mandatory audit evidence together.
4. Durable request identity and replay behavior, backed by database enforcement and tested under simultaneous requests.
5. Traceable reversals that preserve original postings and their actor, source, time, and reason.
6. Real integration into current ledger, receipt-infrastructure, transfer, and relevant MCP paths rather than unused abstractions.
7. Focused PostgreSQL failure/concurrency verification, compatibility tests, and an exact handoff for later phases.
8. Explicit posting-state transitions, validation rules, and balanced debit/credit enforcement wherever a real double-entry journal is within the confirmed accounting boundary.

This phase establishes foundations. Duplicate billing and invoice materialization belong to Phase 3; customer refund/allocation/status policy to Phase 4; supplier payout allocations to Phase 5; reporting definitions/bank matching to Phase 6; and full interface/automation parity to Phase 7. Make only directly required changes in those areas and document their dependency. Do not mark an entire cross-phase gap closed while known affected callers remain inconsistent.

Inventory financial writers across shipments, operational expenses/damages, billing/invoices, customer receipts, company entries/payouts, transfers, bank imports, operating expenses, portal finance, and web/mobile/MCP/automation adapters. For each writer, identify its accounting boundary, entry type, command owner, balance/audit behavior, and integration status. Standardization means one consistent applicable posting contract, not combining portal accounts or forcing every document into a journal. Connect in-scope writers to the shared foundation; identify every remaining bypass and the exact later-phase dependency. An inventory or unused service is not completion evidence, and an unintegrated writer must not be described as standardized.

## 4. Detailed requirements, constraints, and edge cases

### Posting contract, debit/credit rules, and double-entry boundary

- Define one typed financial command contract for the supported operations: economic source/revision, posting identity, initiating actor, party/account scope, monetary facts, effective/posting dates, requested transition, validation evidence, and committed result. Reuse existing structures where correct rather than introducing a speculative generic journal engine.
- Record an operation-level posting matrix: business event, customer/supplier/account roles, debit and credit directions, original/base amounts, required related records, and recognition rule. Reject inconsistent directions, unsupported account combinations, or missing required counterparties before any partial commit.
- Where the confirmed scope includes actual double-entry journals, enforce equal base-currency debit and credit totals for the complete journal at commit, with valid accounts and explicit FX/rounding treatment. Never create an anonymous balancing entry, force a residual to zero, or silently cross currencies to pass the invariant.
- Customer receivable and supplier payable subledgers are distinct obligations. A customer DEBIT of $150 and supplier CREDIT of $100 are not an unbalanced journal requiring an artificial $50 entry. Their independent prices and signs must remain intact. Allocation-only markers also do not create balancing cash entries.
- If Phase 1 defines operational subledgers without a general ledger, implement their confirmed sign/conservation rules, state the double-entry boundary as not applicable, and explain why. Do not claim double-entry accounting was implemented by merely posting two opposite subledger rows. If a journal is required by confirmed policy but unavailable, record the unmet dependency and do not pass that gate.
- Map each shared-contract validation to its enforcing layer: input/schema validation, database constraint, transactional state check, or reconciliation assertion. Validate the complete posting set, not only individual rows.

### A. Currency, precision, and original/base amounts

- Implement the Phase 1 currency contract. Unless a confirmed decision changes it, the existing schema convention is **one USD equals rate units of foreign currency**, so USD amount equals foreign amount divided by rate. Record the selected convention explicitly.
- Preserve adequate FX precision; do not round an exchange rate to two money decimals or invert it twice. Select effective rates deterministically and reject zero, negative, non-finite, unsupported, or otherwise invalid posting inputs.
- Define money rounding and supported currency minor units independently of rate precision. Preserve valid negative adjustments/credit documents, and reject invalid numeric inputs explicitly instead of converting them to zero or dropping them from sums.
- Preserve original currency/amount, base currency/amount, captured rate convention/value, effective time, and provenance for affected new postings. Use existing fields where they accurately support the contract; make only justified additive schema changes.
- Do not reinterpret existing ambiguous FX snapshots as newly correct rates. Identify legacy data that needs Phase 8 reconciliation and expose an explicit unresolved result rather than silently guessing.
- Keep issued document snapshots stable. A later rate change must not reprice historical issued amounts. Unsupported currency combinations and missing posting rates must produce explicit errors or unresolved states according to the contract.
- Existing indicative/default rates may remain for clearly labeled estimates if the product requires them. Do not let a database failure silently authorize those estimates as actual financial posting rates.
- Do not sum incompatible currencies or convert a historical total using today's rate. Defer report redesign while making corrected helper contracts usable by downstream phases.
- Avoid a repository-wide money-type migration unless essential to this phase. If numeric representation changes, prove rounding, bounds, storage, and caller compatibility rather than relying on casts.

### B. Deterministic balance policy

- Customer DEBIT increases debt; customer CREDIT reduces debt. Company DEBIT increases its stored balance and normally reduces supplier payable; company CREDIT decreases stored balance and normally increases payable. Preserve confirmed Phase 1 conventions.
- Exclude customer shipment-allocation-only entries from account balance impact because the main receipt already records the cash effect. Exclude removed bank imports according to the shared metadata policy.
- Separate account projection from shipment-allocation views. An excluded allocation may still be needed to show which shipment received payment; do not delete it or treat it as another receipt.
- Use one explicit total ordering across recalculation, latest-balance reads, exports, and statements, including a stable tie-breaker when transaction and creation timestamps match. Test backdated entries and reversals.
- Return the current running balance on excluded rows without changing the total. Keep statement opening balance, period movement, and closing balance distinct; a filtered/paginated table is not the whole account.
- Reuse the selection and projection policy in affected mutation, summary, export, and balance-only report paths. Do not change revenue/profit definitions in order to standardize ledger balances.
- Separate pure read projection from explicit balance persistence. Plain financial reads must not hide writes that repair historical data on page load. Preserve explicitly requested recalculation workflows through clearly identified commands.
- Scope balances and totals to the correct user/company/currency. Do not reuse customer exclusions for supplier or portal ledgers unless their contracts require them. Keep intentional portal-only accounts separate.

### C. Atomic posting and request identity

- Reuse/extract the smallest typed operation needed by existing callers. Pass the transaction client throughout a financial operation; do not accidentally perform a required write through the global client outside its transaction.
- Commit required entries, payment/transfer identity, applicable existing links, balance changes, and financial audit together. Keep external notifications/provider calls outside the database transaction; replay must not send them again as a new financial event.
- Authenticate, authorize, and validate request shape before returning an existing result. Perform authorized replay lookup before mutable conditions such as outstanding debt reject an already completed request.
- Bind a replay key to a documented scope and canonical financial payload. Include all fields that change the economic outcome. Preserve order where it affects allocation; sort only fields whose order is semantically irrelevant.
- Same key and same operation must return the original committed resource identities in the documented response shape. Same key with a different economic payload must return an explicit conflict without posting again.
- Distinguish transport replay keys from economic posting identity. Retrying the same source/revision through a different request key or caller must not create a second posting. Conversely, equal amounts, dates, and descriptions from genuinely different sources are not sufficient evidence of duplication.
- Preserve the existing partial unique payment-key constraint and nullable-key compatibility. Resolve global uniqueness versus user-scoped lookup deliberately; do not change key scope or require new client fields silently.
- A legacy request without a key must retain an explicit supported behavior. Do not claim it has the same duplicate-submission guarantees as an identified request.
- Handle simultaneous requests with an appropriate PostgreSQL strategy and bounded retries for genuinely retryable conflicts. Protect account balance updates against lost writes and deadlock-prone inconsistent lock order.
- A unique violation can abort a PostgreSQL transaction. Do not catch it and continue writing through that failed transaction. Roll back and resolve/retry from a valid transaction boundary, returning the original result only after confirming it committed.
- Treat missing actors, missing referenced records, invalid amounts, and missing required source identity as explicit failures. Do not use synthetic customer identities, fabricated fallback actors, or broad catches.

### Posting-state transitions and validation

Define a posting lifecycle separately from invoice, shipment, payment-provider, charge-review, and notification statuses. Reuse existing concepts if appropriate; do not add a new status table or enum unless persistence is needed for a concrete operation. At minimum, specify the following semantics, even if their repository names differ:

| Transition or condition | Validation and financial effect |
| --- | --- |
| Unposted -> validated | Required identity, actor, scope, account/sign, monetary/FX facts, effective date, and applicable balance/conservation rules pass; no committed financial effect yet. |
| Validated -> posted | Revalidate mutable conditions in the transaction; claim economic identity, persist the complete posting set and mandatory audit, update balances, and commit exactly once. |
| Posted -> same posted result on replay | Authorize the caller and compare identity/payload; return the committed operation without another financial effect or financial audit event. |
| Posted -> reversed or supported partially reversed | Create explicitly linked compensating postings and audit evidence atomically; keep original economic facts unchanged; enforce the permitted remaining reversible amount. Partial reversal is supported only if the operation contract defines its allocation/conservation semantics. |
| Validation failure or transaction rollback | Return a typed rejection/failure; no committed entries, applications, balances, or success state. A separately recorded request attempt must not masquerade as a posted financial event. |
| Concurrent/conflicting transition | Use transactional version/state/lock checks to prevent stale posting or repeated reversal; return the original result, an explicit conflict, or a bounded retry outcome as appropriate. |

Document permitted and forbidden transitions, preconditions, actors/permissions, retry behavior, required audit evidence, and error mapping. A mutable state summary may record that an operation was reversed, but it must not rewrite the original amount, direction, economic date, or actor. Invoice PAID or shipment COMPLETED alone cannot authorize a posting-state transition.

### D. Reversals and audit integrity

- Preserve original posted amounts, direction, actor, economic source, and timestamps. Reverse through linked compensating entries with explicit reason, effective time, command identity, and reversal actor.
- Reverse an atomic multi-entry transfer as a complete identified operation. Repeating reversal must not post another inverse pair; unrelated source/destination balances must remain untouched.
- Distinguish deletable unposted drafts from posted financial facts using an explicit rule. Preserve existing supported API actions through compatible adapters or clearly documented changes; do not declare success by disabling every edit/delete action.
- Do not reverse an allocation-only marker as if it were a real account posting. Do not delete only a receipt row while leaving its payment/application state falsely valid.
- If a legacy linked record cannot be reversed safely without the Phase 4/5 allocation model, surface the specific dependency and leave it open. Do not implement an incomplete reversal or invent an application to close the gap.
- Make mandatory financial audit writes transaction-aware and fail the financial command if required audit persistence fails. Preserve best-effort non-financial logging behavior for unrelated callers where appropriate.
- Retain a complete financial history with command/source identity, original/reversal links, actor, reason, timestamps, relevant before/after state, monetary/currency evidence, and transaction outcome. Protect required financial audit from accidental edit/delete or cascading loss in changed workflows; make the guarantees and any database-level limitations explicit. Observational request-attempt logs are separate from committed financial audit and may record retries without implying additional postings.
- Keep customer/supplier amounts independent. Foundation refactoring must not replace supplier cost with customer selling price or relabel a transfer as received cash.
- Connect relevant MCP posting to the same foundation with the true initiating identity. Inspect its actual authentication/context contract before choosing an actor; the shipment owner is not automatically the staff/MCP operator.

### E. Compatibility and scope controls

- Preserve unrelated edits and established authorization, localization, validation, API shapes, and supported client behavior. Update directly dependent call sites and documentation together.
- Use existing tooling. Restore dependencies after a selected check fails for missing tools; do not introduce a new testing/database framework merely for convenience.
- Apply additive migrations only where needed, preserve migration checksums, and verify the exact isolated writable database target. Do not run schema push/reset/repair commands against shared data to make tests pass.
- Do not rewrite historical receipts, balances, rates, supplier obligations, or issued invoices in production. Phase 8 owns reviewed historical repairs.
- Keep secrets, bank metadata, personal data, and database credentials out of test reports and third-party systems. Use synthetic fixtures.
- Do not commit, publish, or deploy unless separately requested. Stop task-owned temporary services and clean up only the isolated resources created for validation.

## 5. Execution framework from start to finish

### Step A - Verify prerequisites and map affected paths

1. Read the current phase map, Phase 1 evidence, financial decisions, schema, migrations, and relevant helper/caller/tests.
2. Build a coverage matrix: requirement/gap, existing behavior, proposed change, callers, test, and later-phase dependency.
3. Identify every directly affected balance formula, rate convention, replay check, destructive mutation, global-client write, and financial audit boundary. Check alternate web/MCP paths without duplicating implementations.
4. Resolve routine technical choices from repository patterns. Record any genuine policy blocker precisely and continue independent work.

### Step B - Establish contracts and compatible storage

1. Define the monetary representation, FX snapshot semantics, debit/credit matrix and double-entry boundary, account-entry selection, ordering, posting-state transitions, atomic command result, request versus economic identity, and reversal linkage.
2. Reuse the current schema and helpers where possible; add only fields/constraints justified by the connected workflow.
3. Identify historical ambiguity, duplicate-key/source data, and legacy incompatibilities before enforcement. Preserve existing records and prepare a downstream reconciliation specification rather than silently cleaning data.
4. Validate structural changes on isolated fresh/upgrade fixtures and generate the Prisma client if needed.

### Step C - Implement and connect the foundations

1. Correct money/FX calculation and invalid-input handling, including snapshot selection and legacy-rate ambiguity.
2. Standardize balance policy and integrate it into customer/company writes, summaries, exports, and affected reads. Make response balances reflect committed results rather than a stale pre-transaction calculation.
3. Implement validated posting-state transitions and atomic posting/replay/conflict behavior in relevant existing commands, including same-source attempts with different request keys. Preserve receipt allocation business behavior scheduled for Phase 4 while fixing transaction/idempotency foundations now.
4. Implement auditable reversal foundations and migrate directly supported ledger/transfer mutations. Keep cross-phase operations explicitly unresolved when their allocation dependencies are absent.
5. Integrate true actor/source identity and required audit writes in supported callers. Complete the module/writer integration matrix and account for every bypass. Do not leave the new path bypassed by the existing operation it was meant to repair.

### Step D - Verify functionality, failures, and concurrency

1. Run focused unit tests for mathematical and projection edge cases.
2. Run real PostgreSQL integration tests for committed outcomes, rollback, uniqueness, transaction isolation, reversal linkage, and concurrent writes.
3. Verify API/command compatibility and relevant web/MCP adapters using the existing test mechanisms. Test the public operation as well as its helper.
4. Compare balances across account read, summary, CSV/Excel/PDF export data, and committed mutation responses on one fixture set. Test data consumed by PDF generation even if no visual changes are needed.
5. Run targeted lint/type checks and relevant migration/client validation. Broaden only when failures or affected dependencies justify it.

### Step E - Document and hand off

Persist the implemented contracts, source-linked coverage matrix, migration notes, validation evidence, known exceptions, and prerequisites for Phases 3-7. Update the phase map with the verified status of each sub-requirement. Do not equate new helpers or passing mock tests with complete gap closure.

## 6. Quality assurance and required verification

Use the existing repository runners and isolated PostgreSQL fixtures. Capture expected and actual values, row counts, identities, and error outcomes. Tests must fail against the previous defective behavior and cover the changed behavior rather than merely assert constants.

| ID | Scenario | Required result |
| --- | --- | --- |
| P2-01 | Convert AED 367.25 using 3.6725 AED per USD | USD 100.00; preserved rate precision and original amount; no double inversion |
| P2-02 | Missing/zero/negative/non-finite rate, unsupported currency, or database rate failure | Explicit error/unresolved state; no zero/same-currency success fallback or unauthorized estimate posting |
| P2-03 | Rate changes after issue; ambiguous legacy snapshot | Historical issued snapshot remains unchanged; ambiguous legacy record is identified rather than guessed |
| P2-04 | $100 customer debit, $25 receipt, $25 allocation-only credit | Account balance $75; allocation remains visible where needed but has no second account effect |
| P2-05 | Removed import, null/legacy metadata, tied timestamps, backdated entry, and period/page filters | Consistent exclusions/order; correct opening/movement/closing amounts; repeated read is deterministic and read-only |
| P2-06 | Supplier CREDIT 100 followed by supplier DEBIT 10 | Stored balance -90 under the confirmed convention; customer rules do not alter it |
| P2-07 | Sequential same-key replay after the first operation settles all debt | Original committed IDs/result; no outstanding-debt rejection or extra posting/audit event |
| P2-08 | Same key with changed amount, currency, debtor, target, or semantically significant allocation order | Explicit conflict; no second financial effect; no unauthorized disclosure of another party's result |
| P2-09 | Two simultaneous same-key requests | One committed financial operation with exactly one required posting set and audit event; deterministic replay/conflict handling |
| P2-10 | Concurrent distinct commands on one account and multi-account transfers | No lost balance updates or partial transfer; defined retry exhaustion/error behavior |
| P2-11 | Inject failure after initial entry creation, during linked writes, balance update, or mandatory audit | All financial changes roll back; no phantom payment, one-sided transfer, or successful partial response |
| P2-12 | Retry after rollback or serialization conflict | One eventual committed operation or explicit bounded failure; failed transaction client is never reused |
| P2-13 | Reverse a posted entry/transfer, then repeat the same reversal | Original facts retained; exactly one inverse posting set; correct balances and actor/reason/link evidence |
| P2-14 | Reverse excluded allocation or legacy receipt with unresolved applications | No fabricated real-account movement or partial cleanup; precise supported result/dependency |
| P2-15 | Existing clients without optional request keys; supported edit/delete/cancel adapters | Documented compatible result/shape and explicit limits; no silent new mandatory input |
| P2-16 | Same supported economic operation from web and MCP | Shared math/posting/balance rules with correct actor/source; no duplicate financial effect on replay |
| P2-17 | Fresh/upgrade migrations with existing partial key index and legacy records | Intended schema/constraints present; old records retained; no claim of financial historical repair |
| P2-18 | A confirmed double-entry journal, including foreign currency or rounding | Complete valid journal balances in base currency; independent original amounts retained; no fabricated balancing entry. If no journal is in scope, document and verify the actual subledger boundary instead. |
| P2-19 | Incomplete counterpart, invalid debit/credit direction, or unbalanced applicable journal | Explicit rejection before financial commit; no orphaned posting or silent automatic balancing. |
| P2-20 | Same economic source/revision submitted with different replay keys or through different supported callers | At most one committed economic posting; stable identity or explicit conflict; a transport-key change cannot bypass source protection. |
| P2-21 | Two legitimate distinct sources with the same amount/date/description | Both intended operations survive; appearance-based deduplication does not erase valid financial activity. |
| P2-22 | Invalid, stale, or unauthorized posting-state transition | Explicit failure with no additional entries, balance effects, or false posted state; invoice/shipment labels alone grant no posting authority. |
| P2-23 | Concurrent reversals or reversal racing a related posting/state change | Atomic state/reversible-amount checks prevent duplicate inverse effects; originals, linked state, balances, and financial audit remain consistent. |

The five top-level acceptance criteria require direct evidence:

| Acceptance criterion | Required verification evidence |
| --- | --- |
| The same transaction cannot be posted twice | Durable economic identity and database enforcement; P2-09, P2-20, and the legitimate-source control P2-21. |
| Retries create no additional financial effects | P2-07 through P2-12 verify row counts, committed identities, balances, and audit events, not only response codes. |
| Reversals preserve original history | P2-13, P2-14, and P2-23 verify original facts, compensating links, amounts, state, and retained audit evidence. |
| Balances reconcile to underlying postings | P2-04 through P2-06 plus cross-screen/export/summary comparison; applicable journals also satisfy P2-18/P2-19. |
| Concurrent transactions cannot corrupt records | Controlled PostgreSQL overlap in P2-09, P2-10, P2-12, and P2-23, with expected state/constraint behavior. |

Choose a deterministic scheduling/barrier strategy for concurrent tests; a normal sequential test or arbitrary delay is not proof of concurrency correctness. Mocks may supplement but cannot replace PostgreSQL tests for rollback, unique-index behavior, and isolation.

Compare entry counts and application identities as well as final balance: duplicate debit/credit pairs can cancel numerically while still representing duplicate business events. Verify unrelated users/companies/portal accounts remain unchanged.

If a required test cannot run, provide its exact command, missing prerequisite, attempted remedy, and remaining gate. Never label it passed because a mock or static search passed instead.

## 7. Deliverable specifications

Deliver all six connected capabilities below. They may share existing helpers/services and one engineering report; do not create six unnecessary services, frameworks, or documents simply to match the labels.

1. **Standardized posting service:** A typed, transaction-safe command boundary used by applicable current writers, with debit/credit rules, economic identity, posting-state validation, and documented double-entry/subledger scope. Include the complete module integration/bypass matrix.
2. **FX calculation service:** Shared monetary/FX conversion and immutable snapshot behavior with authoritative rate provenance, precision, original/base amounts, and explicit invalid/missing-rate outcomes.
3. **Balance calculation framework:** One authoritative deterministic projection/persistence policy and connected account/summary/export consumers, with exclusions, sign conventions, period handling, and reconciliation evidence.
4. **Idempotency controls:** Durable replay/source identity, payload conflict handling, database enforcement, sequential and concurrent retry behavior, and documented legacy-key compatibility.
5. **Reversal mechanism:** Identified compensating operations preserving original records, safe linked-state handling, reversible-amount/state validation, and repeated/concurrent reversal protection.
6. **Audit-history framework:** Transactional mandatory financial evidence with actor/source/time/reason, posting/reversal lineage, retained history, and separation from best-effort request/operational logs.

Deliver the necessary surgical implementation and compatible schema/migration/caller changes, not just interfaces. Document the six capabilities in a source-linked Phase 2 engineering report, including prerequisite state, supported transitions, boundaries, data impact, exceptions, and downstream handoff. Add focused regression and real PostgreSQL integration/concurrency tests with sanitized expected/actual evidence. Keep transient logs and credentials out of the repository.

Update the phase map to link the implementation, report, and verification artifacts. Distinguish completed foundation capabilities, later-phase workflow dependencies, and blocked requirements; an unused helper or six sections of documentation alone cannot satisfy these deliverables.

Use these report tables:

- **Coverage:** Gap/requirement | Previous behavior | Implemented change | Connected callers | Test IDs | Status/dependency.
- **Financial contract:** Concept | Currency/sign/selection rule | Precision/order | Error behavior | Legacy compatibility.
- **Module integration:** Module/writer | Accounting boundary | Shared command | Balance/audit path | Connected/deferred/blocked | Test/dependency.
- **Posting lifecycle:** Current state | Requested transition | Preconditions/permission | Atomic financial effect | Audit | Conflict/retry outcome.
- **Validation:** Test ID | Command/environment | Fixture | Expected | Actual | Passed/failed/blocked.
- **Migration/data impact:** Object/change | Preserved behavior | Legacy ambiguity | Validation | Later repair requirement.
- **Handoff:** Remaining issue | Why outside Phase 2 or blocked | Owning phase | Exact prerequisite/evidence needed.

Include one concise Mermaid diagram of the actual implemented flow: authorize/validate -> identify/replay -> transactional posting/audit/balance -> commit -> external notification. Show conflict/rollback paths and reversal identity. Do not diagram an aspirational service as if it were implemented.

The final response must state the verified outcome first, link deliverables, summarize key correctness checks, identify failed/blocked gates, and say whether Phase 2 is complete or partially complete. Never claim production repair or deployment when only local code/fixtures changed.

## 8. Completion enforcement

Phase 2 is fully complete only when all mandatory applicable gates are satisfied:

- [ ] Phase 1 prerequisite evidence is verified; no required accounting decision or schema behavior is fabricated.
- [ ] G13/G15/G17/G23 requirements have a source-linked coverage matrix with clear implementation and downstream boundaries.
- [ ] Every financial module/writer is accounted for in the integration matrix; applicable in-scope paths use the shared contract and remaining bypasses are not presented as standardized.
- [ ] Debit/credit rules and posting-state validation are enforced; actual double-entry journals balance at commit where applicable, and no unrelated subledger amounts are artificially balanced.
- [ ] Monetary/FX calculations use the agreed direction/precision, preserve original/base facts, and surface invalid/missing rates.
- [ ] A shared deterministic balance policy is connected to every in-scope writer/read/summary/export; independent duplicate formulas no longer determine those results.
- [ ] Affected commands persist required financial facts, balances, and audit evidence atomically.
- [ ] Sequential and simultaneous replay tests prove stable request/economic identity, payload conflicts, different-key source protection, uniqueness, and rollback behavior on PostgreSQL.
- [ ] Supported reversals preserve original financial history, cannot repeat the inverse effect, and keep linked states consistent within the implemented scope.
- [ ] Supported web/MCP paths use correct actor/source identity and the common foundation; unchanged caller boundaries and deferred migrations are explicit.
- [ ] Relevant regression, integration, concurrency, Prisma/client, lint, and type checks pass; new migrations preserve existing records and constraints.
- [ ] Documentation, error behavior, compatibility notes, evidence, and Phase 3 handoff are persisted and linked.
- [ ] All six deliverables are implemented and connected: posting service, FX service, authoritative balance calculations, idempotency controls, reversal mechanism, and retained financial audit history.
- [ ] Each of the five top-level acceptance criteria has direct passing evidence, including real concurrent PostgreSQL execution where required.
- [ ] No historical production rewrite, fictitious receipt, unrelated refactor, unrequested deployment, or false completion claim is included.

Do not stop after the first plausible implementation. Correct failures and revalidate the affected outcome. Continue independent authorized work when blocked, but do not bypass a missing business decision or required PostgreSQL check. If any mandatory executable gate remains failed or blocked, report **partially complete** with the precise remaining work. A documented deferral explains an open requirement; it does not close it or justify marking the whole gap fixed.
