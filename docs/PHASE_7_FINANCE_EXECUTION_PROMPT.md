# Phase 7 execution prompt: Automation, financial interfaces, documents, and caller parity

Execute Phase 7 of the JACXI Shipping financial remediation plan end to end. Connect automation, settings, scheduled work, delivery, screens, documents, mobile, and MCP to the verified financial commands and read contracts. Implement and validate working workflows rather than stopping at a configuration flag, updated label, unused adapter, or another prompt.

## 1. Context, purpose, and prerequisites

JACXI Shipping exposes shipment billing, invoices, customer receipts/refunds, company payables/payouts, banking, and reports through event handlers, cron jobs, web screens, PDFs, mobile adapters, and MCP tools. The same economic action must preserve the same identity, authorization, monetary facts, lifecycle, and audit evidence across these channels.

Earlier phases establish approved accounting rules, posting/FX/balance/replay foundations, canonical billing, customer settlement, company settlement, and bank/reporting facts. Phase 7 connects the remaining operational paths and user-facing representations to those foundations. It does not create a new financial engine or repair historical money from display state.

Read the [financial investigation and phase map](./FINANCE_INVOICING_LEDGER_MAP.md). Initial evidence was recorded against revision `27aa6e4`; recheck source/schema/callers against the current checkout. The primary gaps are:

- **G19:** Event/batch invoicing, payment terms, email and collection switches, and intended schedules are only partly connected. Automated PAID decisions can rely on CASH/shipment flags instead of real applications.
- **G20:** Invoice detail, list, and PDF can show different lines/totals; creation actions target unsupported endpoints; marking SENT is not consistently the same as actually requesting delivery.

Related dependencies include **G23** caller/actor/audit parity, Phase 4/5 settlement command behavior, and Phase 6 metric/banking contracts. Reuse these actual implementations rather than duplicating their logic inside a UI, renderer, job, or MCP provider.

Verify prerequisite results:

1. **Phase 1:** Confirmed recognition, issue/paid/delivery meaning, terms/date/timezone policy, collection behavior, scope boundaries, field meanings, and migration coverage.
2. **Phase 2:** Atomic financial commands, economic/request identity, accurate money/FX, balance/reversal/posting-state validation, and required financial audit.
3. **Phase 3:** Canonical source/charge/line/debt identity, issued document snapshots, exact eligibility, and supplement/credit rules.
4. **Phase 4:** Confirmed customer receipts/refunds, exact applications, residuals, and shared financial state transitions.
5. **Phase 5:** Confirmed supplier payouts, partial applications/advances, independent company obligations, and truthful statements.
6. **Phase 6:** Staged bank evidence, supported match/create commands, common financial metric/read contracts, and explicit completeness/currency/date scope.

The [Phase 1 prompt](./PHASE_1_FINANCE_EXECUTION_PROMPT.md), [Phase 2 prompt](./PHASE_2_FINANCE_EXECUTION_PROMPT.md), [Phase 3 prompt](./PHASE_3_FINANCE_EXECUTION_PROMPT.md), [Phase 4 prompt](./PHASE_4_FINANCE_EXECUTION_PROMPT.md), [Phase 5 prompt](./PHASE_5_FINANCE_EXECUTION_PROMPT.md), and [Phase 6 prompt](./PHASE_6_FINANCE_EXECUTION_PROMPT.md) are specifications, not proof the work ran. Verify the real code, decisions, migrations, and evidence. If a dependency is absent, finish independent authorized work and record the exact blocked outcome without inventing policies or prior completion.

The investigated environment uses Next.js, React, TypeScript, Prisma/PostgreSQL, React Native mobile adapters, and Windows paths/commands. Read current project/framework/component guidance, installed package docs, and available test tools before editing. Preserve unrelated worktree changes and supported behavior outside this phase.

## 2. Expert role and responsibilities

Act as a senior financial-application and workflow engineer specializing in durable automation, transactional command integration, delivery lifecycle, typed web/mobile/MCP contracts, immutable financial documents, and end-to-end verification.

Own consistency from persisted policy and trigger through authorized command execution, committed financial result, delivery attempt, and user-visible outcome. Separate issuance, payment settlement, external acceptance/delivery, bank reconciliation, and operational shipping state. A scheduler run, toast, printed PDF, CASH label, or SENT flag alone does not prove a financial event or external delivery occurred.

Reuse established services and design-system patterns. Implement the smallest connected orchestration and view adapters needed by supported workflows. Avoid speculative queue platforms, broad visual redesign, invented offline/provider capabilities, or a second accounting/reporting implementation.

## 3. Objectives, scope, and source map

**Objective:** Every supported automatic and manual financial action invokes the same validated command contract; settings and schedules behave as advertised; financial screens/documents share authoritative data; and web/mobile/MCP users receive truthful, consistent results, including partial failures, replays, and delivery uncertainty.

| Gap/dependency | Required outcome | Boundary |
| --- | --- | --- |
| G19 | Effective persisted settings, unified event/batch eligibility and terms, scheduled job coverage, safe catch-up/retry, and actual receipt-based settlement. | Do not auto-invent cash or rewrite old due dates to satisfy current settings. |
| G20 | Supported creation/send actions and identical issued financial facts across list/detail/preview/PDF/email/mobile/MCP representations. | Live settlement data may change with an explicit as-of view; issued monetary snapshots remain fixed. |
| G23 caller parity | True actor/service identity, shared posting/audit/replay commands, and consistent errors/outcomes for actual alternate callers. | Do not impersonate a customer or grant an automation/MCP caller broader authority than the operation requires. |
| Phases 4/5/6 contracts | Correct receipt/payout/match/report actions and residual/completeness/currency facts surfaced through supported adapters. | Do not redesign settlement or reporting formulas already owned by the earlier phases. |
| G24 accounting boundary | Clear customer/supplier/vendor/portal document and account meanings throughout the product. | A portal statement or shipment summary is not automatically an official JACXI invoice or cash receipt. |

### Existing source and callers to inspect

| Area | Starting points |
| --- | --- |
| Automation policy and persistence | [Settings defaults](../src/lib/settings/automation-settings-defaults.ts), [settings storage](../src/lib/settings/automation-settings.ts), [settings API](../src/app/api/settings/automation/route.ts), [settings screen](../src/app/dashboard/settings/page.tsx) |
| Event/batch invoicing | [Shipment intake](../src/app/api/shipments/route.ts), [container updates](../src/app/api/containers/[id]/route.ts), [auto-invoice service](../src/lib/services/auto-invoice.ts), [generation API](../src/app/api/invoices/generate/route.ts), [invoice cron](../src/app/api/cron/auto-generate-invoices/route.ts) |
| Collections and recurring work | [Overdue cron](../src/app/api/cron/mark-overdue-invoices/route.ts), [reminder cron](../src/app/api/cron/send-payment-reminders/route.ts), [recurring processor](../src/lib/recurring-expenses.ts), [manual recurring process API](../src/app/api/finance/recurring-expenses/process/route.ts), [bank sync cron](../src/app/api/cron/sync-bank-transactions/route.ts) |
| Schedules and job access | [Deployment schedule](../vercel.json), [cron authorization](../src/lib/cron-auth.ts), [package scripts](../package.json), [custom server](../server.ts) |
| Delivery | [Email operations](../src/lib/email.ts), [invoice email templates/helpers](../src/lib/email/invoiceEmails.ts), [notification helpers](../src/lib/notifications.ts) |
| Web invoice API and actions | [Invoice list API](../src/app/api/invoices/route.ts), [invoice detail/mutation API](../src/app/api/invoices/[id]/route.ts), [invoice list](../src/app/dashboard/invoices/page.tsx), [legacy creation screen](../src/app/dashboard/invoices/new/page.tsx), [invoice detail screen](../src/app/dashboard/invoices/[id]/page.tsx), [billing tab](../src/components/shipments/ShipmentBillingTab.tsx) |
| Invoice/receipt rendering | [Official PDF API](../src/app/api/invoices/[id]/pdf/route.tsx), [server invoice template](../src/components/invoices/pdf/InvoiceTemplate.tsx), [client invoice PDF](../src/lib/utils/generateInvoicePDF.ts), [shipment PDF](../src/lib/utils/generateShipmentInvoicePDF.ts), [preview modal](../src/components/invoices/InvoicePreviewModal.tsx), [carrier statement](../src/lib/carrier-soa-print.ts) |
| Settlement/banking/report surfaces | [Record payment screen](../src/app/dashboard/finance/record-payment/page.tsx), [carrier settlement modal](../src/components/finance/CarrierSettlementModal.tsx), [banking screen](../src/app/dashboard/finance/banking/page.tsx), [financial reports](../src/app/dashboard/finance/reports/page.tsx), [aging screen](../src/app/dashboard/finance/reports/aging/page.tsx) |
| Mobile | [Invoice API adapter](../mobile/src/api/invoices.ts), [invoice types](../mobile/src/types/invoice.ts), [invoice hooks](../mobile/src/hooks/useInvoices.ts), [customer invoice detail](../mobile/src/screens/customer/InvoiceDetailScreen.tsx), [finance adapter](../mobile/src/api/finance.ts) |
| MCP and audit | [MCP provider](../mcps/jacxishipping/src/data-provider.ts), [MCP tools](../mcps/jacxishipping/src/tools.ts), [financial audit](../src/lib/audit.ts), [entity audit](../src/lib/entity-audit-history.ts), [system audit](../src/lib/system-audit.ts) |
| Verification | [Automation settings tests](../src/lib/settings/automation-settings.test.ts), [PDF scope tests](../src/lib/billing/invoice-generation-scope.test.ts), [workflow tests](../src/app/api/workflow-routes.test.ts), [Playwright config](../playwright.config.ts) |

This is a starting inventory, not permission to modify every linked file. Trace actual writers/readers, generated types, cached queries, and supported deployment modes. Use relevant existing tests and framework/component guidance; do not treat a declared setting, unused helper, or successful PDF construction as proof of a working end-to-end workflow.

## 4. Detailed requirements and constraints

### A. Authoritative automation settings and trigger policy

- Inventory every financial automation setting and its real consumers: master/event/batch invoicing, payment terms, email delivery, overdue marking, reminders, and directly related recurring/bank-sync controls. Preserve unrelated tracking/AI settings and avoid changing their behavior without a direct dependency.
- Define each flag's scope and interaction. Distinguish disabling automatic triggers from denying an authorized manual action. Event, cron, manual trigger, retry, and admin preview must not accidentally bypass the intended policy or block unrelated supported work.
- Persist validated settings reliably for the actual supported single/multi-instance deployment. A local filesystem write that fails or disappears across server instances cannot be reported as saved authoritative policy. Reuse an appropriate existing durable configuration pattern; do not introduce a new cloud service for convenience.
- Read errors, malformed configuration, stale versions, and unavailable storage must surface explicit state. Distinguish legitimate first-run defaults from corrupt/unreadable stored policy; never silently re-enable all financial automation after a read failure.
- Preserve effective version/time and the policy snapshot relevant to a job/command. Handle concurrent settings updates without silently losing unrelated fields, and document when an in-flight operation rechecks a newly disabled flag.
- Use configured terms and approved business-date/timezone rules, including zero-day terms. New policy applies to the intended new operations; existing issued due dates, tax/FX, and monetary snapshots must not be silently recomputed.
- Settings save/read APIs and screens must show committed values and actionable failure, not optimistic success with unpersisted configuration. Record required actor/audit evidence for financial-policy changes and preserve authorization.

### B. Unified event, batch, and manual financial commands

- Route intake auto-invoice, container completion, batch catch-up, manual generation, and actual MCP/alternate generation through the same Phase 3 eligible-source and document commands. Use trigger-specific policy adapters rather than independent invoice-writing algorithms.
- Cover eligible credit/DUE and cash-mode shipments according to policy. The presence of at least one completed cash shipment cannot be a hidden prerequisite for billing other eligible credit shipments.
- Determine eligibility, pricing/source revision, exact debt links, document scope, and financial state from the validated transaction context. Do not use a stale shipment snapshot captured before materialization/adjustments to declare an invoice paid.
- CASH mode or shipment COMPLETED never fabricates a receipt/application. Only Phase 4 settlement evidence may produce customer paid state; supplier paid status uses Phase 5 facts. Automation cannot bypass those invariants with direct status writes.
- Multiple triggers reaching the same source/revision must preserve economic identity across job/request keys, channels, and process restarts. Retry/catch-up must not generate another full invoice, duplicate purchase debt, or lose a required supplement/credit.
- Define success, no eligible work, already processed, disabled, blocked, partial, retryable failure, and permanent failure outcomes. An empty successful batch is distinct from a swallowed database exception returning zero counts.
- Maintain true actor and initiating channel. An authorized human manual trigger retains its actor; scheduled work uses an explicit supported service/job identity and policy authority, not the shipment owner's ID or a fabricated user row.

### C. Scheduling, durable execution, and recoverability

- Inventory intended jobs, current handlers, deployment schedules, execution platform/timezone, settings, credentials, and frequency. Cover automatic invoices, overdue marking, reminders, recurring expense generation, and bank synchronization where supported by the confirmed scope.
- A declared route or comment is not an active schedule. Connect intended schedules using the supported deployment configuration and documented runtime limits; do not launch redundant in-process schedulers on every server instance.
- Use bounded batches, deterministic selection/cutoffs, resumable progress, and durable job/occurrence identity. Overlapping cron/manual invocations, process restarts, leases/timeouts, and at-least-once dispatch must not duplicate financial work.
- Reuse Phase 2/3 command identity, transaction/audit, and state/version protection. Add only the minimal durable execution/delivery records required by actual failure cases, not a speculative job platform.
- Make per-item transaction outcomes explicit. One invalid customer/document/source must not silently poison the whole batch, disappear from totals, or be reported as processed. Preserve committed child results and safe retry of unfinished work.
- Define retryable versus permanent errors, bounded attempts/backoff, stale-work recovery, and manual retry/inspection where required. Never reuse an aborted database transaction or retry an external side effect as if its outcome were certainly absent.
- Use calendar-aware recurrence, due-date boundaries, month-end/timezone/daylight-saving behavior, and approved catch-up rules. A scheduler outage must not silently skip every missed billing/expense/reminder occurrence or create an unbounded burst on recovery.
- Recurring expense generation uses occurrence identity and the approved recognition/paid meaning. A generated recurring record or autoCreatePaid flag is not proof of a new bank transfer; preserve actual cash/posting evidence rules.
- Bank sync dispatch must invoke Phase 6 staging/reconciliation behavior and retain safe checkpoint semantics. It cannot reintroduce direct counterparty posting or duplicate a matched receipt/payout.
- Respect cron versus human authorization boundaries and environment prerequisites. Test jobs with synthetic data and delivery adapters; do not run real customer batches, scheduled deployments, or money movement as validation.

### D. Collection states, reminders, and honest delivery

- Separate invoice issuance, current settlement/overdue state, delivery requested, queued, provider accepted, delivered, failed, and unknown outcome where those distinctions are supported. A status transition to SENT is not evidence of delivery, and provider acceptance is not confirmed inbox delivery.
- Give each invoice/reminder delivery intent a stable identity tied to the exact document/snapshot, recipient/channel, and permitted occurrence/window. An explicit authorized resend may create a distinct tracked attempt without regenerating financial obligations.
- Use configured send/reminder/collection switches and contact/collection policies. Automatic overdue state and reminder sending must have independent documented controls; reminder failure or missing email must not prevent valid financial due-state derivation.
- Include partial/sent invoices with actual open residuals under Phase 4 policy. Reminders quote current eligible remaining amount and document/currency facts, not full invoice face value after partial settlement.
- Define reminder thresholds, due-date/calendar timezone, missed-window catch-up, quiet/suppression policy where already required, and recovery behavior. Do not invent a new collections policy or send all missed reminders simultaneously by default.
- Revalidate payment/refund/credit, dispute/hold, due date, recipient, and policy before sending an outdated intent where possible. If financial state changes during an external send, preserve the actual message snapshot/evidence and surface the race instead of claiming impossible atomic recall.
- Persist issuance/financial changes and any required delivery intent together; perform external sends after commit. A delivery failure must not undo a valid invoice or fabricate another invoice/payment on retry.
- Inspect and honor existing email/provider return values as well as thrown errors. A returned success=false must not become SENT success. Record recipient/channel, attempt, provider reference where available, response classification, and audit correlation without logging credentials or sensitive payloads unnecessarily.
- Use provider idempotency/durable dispatch evidence where supported. Do not promise exactly-once external email delivery when the provider lacks that guarantee; handle accepted-but-unrecorded/unknown outcomes explicitly and distinguish duplicate prevention from absolute delivery certainty.
- Missing contact, disabled provider, expired download link, rejected message, and notification-only failure require truthful user/job outcomes. Delivery/test configuration must not send real customer emails, messages, or webhooks during validation.

### E. Shared issued-document and live financial view contract

- Define one typed authoritative document/read contract used by invoice list/detail/preview/PDF/email/mobile/MCP where they represent the same document and scope. Reuse issued snapshots and prior-phase facts rather than copying free-form calculations into each renderer.
- Preserve invoice identity/revision, creditor/customer identity and relevant issued details, lines and signed amounts, subtotal, discount, tax, total, currency/FX evidence, issue/due dates, and supplement/credit ancestry. Do not reprice or hide issued lines because current ledger descriptions or assignments changed.
- Separate immutable issued facts from live applications, amount paid/remaining, refund state, reconciliation warnings, delivery state, and as-of metadata. An original archived invoice and a current statement can differ in settlement date only if their purpose/as-of scope is explicit; they cannot disagree about the issued obligation.
- Keep missing/ambiguous ledger/source links visible as diagnostics without filtering stored billed amounts out of a customer document. A read/preview/export/download must not repair records or materialize charges silently.
- Map server amount/amountRemaining/userId/status fields to mobile/client names explicitly. Preserve all supported partial/void/refunded and credit states, null due dates, zero amounts, signed adjustments, and currency precision; do not coerce unknown status to PAID or missing balance to zero.
- Distinguish an official invoice, confirmed payment receipt, shipment charge summary, supplier statement, vendor document, and portal-only statement. A generated shipment PDF is not proof of cash received merely because its button or filename says receipt.
- Use the same authoritative data and supported locale/date/currency formatting across renderers. Preserve negative signs, units, quantities, long descriptions/VINs, multi-shipment scope, and exact totals through page breaks, fonts, and print layouts.
- Preserve document/tenant ownership checks in session, mobile/MCP, and signed-download paths. Links/tokens must be scoped, valid, and suitable for their delivery context; document download cannot broaden customer access or imply an expired link was successfully delivered.

### F. Web, mobile, MCP, and action parity

- Build a supported-action matrix for generation, issue/send/resend, receipt/credit application, refund/reversal/dispute, supplier payout, bank import/match, reporting, and document download. State the shared server command/read contract, permissions, request/result shape, idempotency, and channel support.
- Replace unsupported invoice creation calls and legacy item/exchange-rate payloads with the actual canonical generation command and scope selection. Correct redirects/result handling for one or multiple generated customer documents; do not recreate a parallel POST endpoint that bypasses billing integrity.
- Map paid/refunded/void/dispute actions to the Phase 3/4/5 commands with explicit evidence and identity. Buttons and mobile adapters must not synthesize payment dates/receipts or arbitrary statuses to make a UI action succeed.
- Compound actions such as void-then-dispute must use a supported atomic command or display/recover from explicit committed steps. Do not claim the whole request succeeded when only the first monetary operation committed.
- Preserve request/economic identity across repeated submit, retry after timeout, stale cache, refresh, and alternate clients. Client-side disabling/debouncing is useful UX but not the financial duplicate-prevention mechanism.
- Refresh/invalidate relevant cached invoice, balance, charge, shipment, company, and report views after committed operations. A failed request must not leave a successful optimistic paid/settled badge or hide an already committed server result.
- Keep partial/bulk outcomes, applied/unapplied/refundable/residual amounts, disabled/blocked eligibility, bank matching versus posting, and report completeness explicit. Actionable errors must preserve form inputs and avoid unsafe automatic retry of an uncertain monetary result.
- Mobile binary download/share paths must use supported platform byte/content-type handling and preserve authentication and filename/currency/document scope. Do not assume desktop Blob URLs, filesystem APIs, or offline retry exist in React Native.
- MCP tools retain the true initiating identity/permissions, exact source IDs, normalized request/result types, and shared commands. Tool execution must not write financial rows independently or attribute an operator's action to the customer owner.
- Preserve existing design system, localization, supported accessibility patterns, navigation, and responsive breakpoints. Limit visual changes to usable, accurate financial interactions; do not turn this integration phase into an unrelated UI redesign.

### G. Observability, compatibility, and scope controls

- Correlate trigger, job/occurrence, policy version, financial command, document/snapshot, delivery intent/attempt, actor, and result IDs. Distinguish attempted work, committed money/documents, no-op/disabled items, pending delivery, and unresolved/failed work in counts and logs.
- Provide the minimal existing UI/API/log visibility needed to inspect failed/partial jobs and safely retry eligible work. Operational logs do not substitute for mandatory financial audit or actual provider confirmation.
- Keep supported public responses compatible where correct and update directly dependent shared/mobile/MCP types and tests together. Version intentional semantic changes explicitly and fail unsupported legacy actions with a usable migration path rather than silent coercion.
- Add only justified durable settings/job/delivery/view storage and compatible migrations. Preserve applied migration history, original financial facts, existing integrity constraints, and unresolved historical discrepancies for Phase 8.
- Use existing test/package/framework/component tooling; restore missing dependencies only after manifest changes or a selected missing-tool failure. Avoid unnecessary schedulers, queues, abstraction layers, new UI libraries, and unrelated refactors.
- Use isolated synthetic databases, fake clocks, provider/delivery fixtures, and test-owned servers. Existing test settings helpers mutate a workspace configuration file; isolate their persistence or preserve original fixture configuration so parallel tests do not alter shared automation settings.
- Preserve authorization and sensitive data boundaries in every channel. Keep credentials, real recipient data, bank payloads, download tokens, and private document contents out of reports and third-party systems.
- Do not deploy schedules, send real notifications, connect live bank accounts, move money, mass-generate production invoices, or run historical repair without separate authorization. Clean up only explicitly task-owned temporary resources.

## 5. Execution framework

### Step A - Verify foundations and inventory callers

1. Read actual Phase 1-6 evidence, current source/schema/migrations, project/framework guidance, settings, schedule configuration, and existing tests.
2. Map each financial trigger/setting/job, delivery action, document renderer, and web/mobile/MCP writer/reader to the shared command or read contract it should use.
3. Reproduce configured-terms/email switches being ignored, cash-only batch selection, status-only send, screen/PDF differences, legacy creation calls, and mobile contract mismatches using synthetic fixtures.
4. Record actual supported deployment/channel capabilities, unresolved prerequisite or policy decisions, and the smallest connected scope. Do not assume a prompt, route, or configuration comment is implemented evidence.

### Step B - Define policies, view contracts, and durable boundaries

1. Specify settings persistence/version/default/error semantics and flag interactions across event, cron, manual, and retry paths.
2. Define source/occurrence identity, per-item transaction/batch outcomes, replay/recovery, and intended schedules/timezones.
3. Define delivery intent/attempt state, response semantics, provider uncertainty, and post-commit behavior independently of financial issuance/settlement.
4. Define issued versus live document fields and action/request/result mappings across channels. Make only justified compatible schema changes and verify isolated upgrade/fresh behavior.

### Step C - Connect automation and delivery

1. Route event/batch/manual generation to canonical commands, honor effective settings/terms, and remove stale CASH-derived paid decisions.
2. Connect intended overdue/reminder/recurring/bank jobs with documented dispatch authorization, deterministic calendar/selection, bounded execution, safe progress, and failure recovery.
3. Implement truthful send/resend/reminder behavior and post-commit dispatch using existing providers/adapters with durable identities and explicit unknown/failure outcomes.
4. Persist financial/audit/job outcomes correctly, preserving individual committed results while exposing blocked/partial work. Validate without contacting real recipients or financial providers.

### Step D - Connect document and action parity

1. Align list/detail/preview/PDF/email data and signed download paths to the authoritative issued/live contracts.
2. Replace unsupported creation/status-only/compound financial actions with connected commands and correct response navigation.
3. Update web/mobile/MCP types, methods, download handling, permission/actor/retry context, cache refresh, and user-facing pending/partial/error states.
4. Align relevant banking/report/statement labels and scope/as-of/completeness displays with Phase 5/6 facts. Preserve existing design/localization and independent portal/vendor meanings.

### Step E - Verify complete workflows and hand off

1. Run focused settings/clock/eligibility/delivery/adapter/unit tests and public API/service fixtures.
2. Run real PostgreSQL overlap/replay/rollback/recovery tests and compatible migration checks using synthetic data and test-owned runtime resources.
3. Run browser-level action/read verification at representative supported viewports, actual PDF content/rendering checks, and supported mobile/MCP contract tests. Mark unavailable native/device execution precisely rather than inventing parity evidence.
4. Compare identities, row counts, financial facts, policy/job/delivery outcomes, renderer values, and independent account state; fix caused defects and rerun relevant tests.
5. Run appropriate Prisma/client/type/lint/regressions, review remaining bypasses, and persist evidence plus Phase 8 prerequisites. Update G19/G20 status only when the required connected outcomes are verified.

## 6. Quality assurance and measurable acceptance tests

Use existing runners, isolated synthetic PostgreSQL, controlled clocks/scheduler invocations, and provider stubs. Test complete workflows as well as helpers; HTTP 200, a success toast, exported function, or generated PDF object is not enough.

| ID | Scenario | Required result |
| --- | --- | --- |
| P7-01 | Master automation disabled across event/cron/retry paths | No disabled automatic financial work; explicit skip outcome; supported manual semantics follow the documented policy rather than a hidden bypass. |
| P7-02 | Each intake/completion/batch/email/overdue/reminder flag toggled independently | Exact intended behavior and interaction; one disabled feature does not implicitly enable or silently suppress another. |
| P7-03 | Settings storage missing legitimately, corrupt, unreadable, or save fails | Recognized defaults only when valid; explicit corruption/unavailable/save error; no false persistence success or silent all-enabled recovery. |
| P7-04 | Concurrent settings updates and separate server/job instances | Committed/versioned policy observed consistently; no lost fields or process-local-only success. |
| P7-05 | Zero-day/45-day terms, timezone boundary, and later policy edit | Correct terms on intended new documents; issued dates/amounts unchanged; settings version/time traceable. |
| P7-06 | Completed containers with only eligible DUE shipments or mixed service modes | Canonical eligible billing runs without requiring a completed cash shipment; no fabricated payment. |
| P7-07 | Intake/completion/batch/manual triggers overlap for the same source revision | One intended billing/debt/adjustment outcome and stable identities; no duplicate charge or full invoice. |
| P7-08 | Materialization/pricing/application changes after initial job selection | Transactional revalidation prevents stale monetary/paid state; valid conflict/retry/no-op is explicit. |
| P7-09 | CASH mode or COMPLETED flag without attributable receipt | Invoice remains financially truthful; no invented receipt, amountPaid, or paid charge status. |
| P7-10 | Batch includes valid, already-processed, blocked, and failing items | Accurate item counts/outcomes and complete committed records; safe retry of unfinished work without replaying successes. |
| P7-11 | Process crash before/after financial commit or job acknowledgement | Durable recovery produces no duplicate economic effect; uncertain delivery/job state remains visible rather than guessed. |
| P7-12 | Intended schedule absent, invalid cron authority, missing environment, or duplicate dispatch | Verified handler/schedule contract, rejected unauthorized request, explicit unavailable configuration, and protected overlap. |
| P7-13 | Overdue debt with missing contact or reminders disabled | Correct independent due-state policy and no unauthorized send; provider/contact failure does not erase genuine debt or fabricate status. |
| P7-14 | USD 100 invoice with USD 40 paid reaches reminder/overdue processing | USD 60 residual and agreed partial/overdue state; no reminder for full face value or omission due to partial status. |
| P7-15 | Reminder threshold, exact due-date boundary, scheduler outage, DST/month-end | Deterministic approved calendar/catch-up behavior; no permanently skipped occurrence or unapproved burst of missed reminders. |
| P7-16 | Payment/refund/credit/dispute races a queued reminder | Revalidated suppression/content or explicit preserved external-send race evidence; no false promise of recall/atomic external delivery. |
| P7-17 | Concurrent reminder/send workers and retry of one delivery intent | One intended durable attempt/occurrence under supported provider guarantees; no duplicate financial event; permitted explicit resend tracked separately. |
| P7-18 | Send disabled, missing recipient/provider, returned success=false, or thrown delivery error | Truthful skipped/failed state, valid invoice retained, no SENT/delivered success or duplicate invoice on retry. |
| P7-19 | Provider accepted but local acknowledgement fails; explicit resend | Accepted/unknown versus delivered state remains honest; provider identity used where available; no unsupported exactly-once claim. |
| P7-20 | Customer/session/mobile/MCP/signed-download access and expired link | Correct document/owner scope and response; expired/wrong target rejected; delivered URL/attachment fits the supported recipient context. |
| P7-21 | Recurring expense manual/cron overlap and missed occurrences | One supported record per occurrence, correct calendar/catch-up, no fabricated bank payment, and safe resumable progress. |
| P7-22 | Bank sync job retries/overlaps a manual import/match | Phase 6 staging/checkpoint/match identity preserved; no direct ledger-posting bypass or duplicate receipt/payout. |
| P7-23 | Ledger descriptions/assignment change after invoice issue | List/detail/preview/PDF/email retain identical issued lines and totals; warnings do not hide billed values. |
| P7-24 | Partial receipt/refund/supplement changes current settlement after issue | Original issued snapshot stable; current residual/application/as-of facts consistently shown without treating the document as repriced. |
| P7-25 | Credit note, zero amount, tax/discount, foreign currency, long lines, multiple pages | Exact signed numbers, units, dates, currency, lineage, and readable rendered totals across supported outputs. |
| P7-26 | Shipment summary, official invoice, payment receipt, supplier/vendor/portal statement | Correct document meaning, creditor/scope, and proof-of-payment labeling; no accidental consolidation or financial mutation on download. |
| P7-27 | Web/mobile legacy creation action and one/multiple generated invoices | Supported canonical payload/endpoint, truthful result navigation, no unsupported POST or independent invoice-writing path. |
| P7-28 | Paid/refund/reversal/credit/payout actions from supported channels | Same validated shared command, exact evidence, permission, actor, amounts, identities, and errors; no status-only fabricated cash. |
| P7-29 | Compound void/dispute action fails after one step | Atomic supported result or explicit recoverable committed-step state; no false all-success or hidden irreversible first step. |
| P7-30 | Double submit, timeout retry, stale cache, status/type/nullable-field differences | Stable economic/request identity and correct exhaustive mappings; no duplicate financial effect, stale paid badge, or missing-value-to-zero coercion. |
| P7-31 | Mobile binary PDF download/share and MCP document action | Valid authenticated bytes/content type/document identity; supported platform handling; unavailable device validation labeled accurately. |
| P7-32 | Equivalent report/banking/company view through web/mobile/MCP/export | Phase 5/6 definitions, scope, currency, as-of and completeness agree; no misleading MATCHED/zero/delivered labels. |
| P7-33 | Plain read/preview/hover/download, failed submit, and notification-only error | No hidden financial writes; correct cache/error recovery and committed-result truthfulness; form intent retained safely. |
| P7-34 | Keyboard use, focus/errors, supported responsive breakpoints and print rendering | Existing accessibility/localization/design conventions preserved; essential actions, signed amounts, and document content remain usable. |
| P7-35 | Fresh/upgrade migrations and restart with pending job/delivery/config records | Compatible original financial data, durable policy/work identities, and safe recovery; no historical reposting. |
| P7-36 | Test suite parallelism, configuration persistence, audit failure, external adapters | Isolated settings/resources, no real notification or money movement, required audit/financial rollback, and unchanged unrelated accounts/settings. |

### Top-level acceptance criteria

| Criterion | Required verification evidence |
| --- | --- |
| Settings and intended jobs behave consistently with persisted approved policy | P7-01 through P7-06 and P7-12 through P7-15 verify effective flags, terms, deployment/persistence scope, and calendar behavior. |
| Repeated/overlapping events and recovery do not duplicate financial work | Controlled PostgreSQL P7-07 through P7-11, P7-17, P7-21, P7-22, and P7-35 verify identity, revalidation, progress, and restart. |
| Collection and delivery states reflect actual financial and external evidence | P7-09, P7-13 through P7-20, and P7-24 verify residuals, suppression, return values, uncertainty, and independent invoice preservation. |
| Screens and documents represent the same authoritative issued/live facts | P7-20 and P7-23 through P7-26 plus P7-31/P7-34 verify actual data, access, signed amounts, settlement scope, bytes, and rendering. |
| Supported channels use equivalent commands and truthful outcomes | P7-27 through P7-33 verify creation/actions, method/type/actor mappings, compound/partial results, retry, cache, and report/matching contracts. |
| Validation proves connected behavior without altering shared or external systems | P7-34 through P7-36 plus public API/browser/PDF/mobile/MCP evidence verify compatibility, usability, isolation, and explicit unexecuted gates. |

Use fake clocks for calendar rules and controlled overlap/barriers for concurrency; arbitrary sleeps or sequential mocks do not prove job/state safety. Compare document/command/source identities, counts, audit, financial values, delivery outcomes, and unrelated-account state, not merely visible labels.

Browser checks must use the existing supported harness and test-owned runtime/data. PDF tests must inspect actual content and representative rendered output, not only construction success. Run native/mobile or equivalent supported platform checks where available; API tests alone cannot prove native sharing behavior.

If a mandatory check cannot run, record its exact command/tool, missing prerequisite, attempted remedy, and unmet outcome. Do not convert a static search, mocked send, API test, or screenshot into proof of a different required PostgreSQL/provider/device behavior.

## 7. Deliverables and output format

Deliver six connected capabilities, reusing current modules and infrastructure where appropriate rather than creating six unnecessary systems/documents:

1. **Authoritative automation settings and policy integration:** Validated durable persistence/version/error semantics, effective flag/terms behavior, and explicit event/batch/manual policy boundaries.
2. **Unified scheduled/event execution and recovery controls:** Shared financial command dispatch, intended schedule/authorization coverage, stable job/occurrence identity, bounded batches/retry/recovery, and truthful per-item outcomes.
3. **Invoice/collection delivery lifecycle:** Post-commit send/resend/reminder intents and attempts, residual-aware content, suppression/catch-up policy, actual provider outcome/uncertainty, and no delivery-driven duplicate finance.
4. **Shared financial document/read contract and rendering:** Stable issued snapshots plus explicit live settlement/as-of facts consumed consistently by current list/detail/preview/PDF/email/mobile/MCP documents with correct access and document meaning.
5. **Web/mobile/MCP action and view adapters:** Supported canonical endpoints/payloads/types, true actor/permissions/replay, usable compound/partial/error/cache/download behavior, and consistent Phase 5/6 report/banking facts.
6. **Cross-channel automation and document verification evidence:** Focused tests plus real PostgreSQL replay/recovery/migration checks, public API/browser/PDF and supported mobile/MCP results proving G19/G20 and the immediate caller dependencies.

Provide connected implementation, justified compatible schema/migration/configuration changes, and a Phase 7 engineering report. The report must state actual prerequisites, policy/job/delivery/read contracts, old caller behavior replaced, legacy compatibility, tests and unexecuted gates, and Phase 8 handoff. Unused interfaces, schedule comments, or a success toast do not satisfy implementation deliverables.

Use these report tables:

- **Coverage:** Gap/requirement | Current mismatch | Implemented behavior | Connected trigger/channel | Test IDs | Complete/partial/blocked.
- **Settings and jobs:** Setting/job | Effective policy/version | Trigger/authorization | Calendar/selection | Durable identity/recovery | Outcome visibility.
- **Delivery:** Document/snapshot/recipient scope | Intent/attempt | Provider result | Financial versus delivery state | Retry/uncertainty | Evidence.
- **Channel contract:** Action/read | Shared command/DTO | API/type mapping | Actor/permission | Idempotency/cache/result | Supported/blocked platform.
- **Document parity:** Document type/revision | Issued facts | Live/as-of facts | Renderers/currency | Actual content/render check | Limitation.
- **Validation:** Test ID | Command/tool/database/device mode | Fixture | Expected | Actual | Passed/failed/blocked.
- **Handoff:** Remaining issue | Owning phase/gap | Required durable identity/data/repair contract | Missing evidence or rollout prerequisite.

Include concise Mermaid diagrams of the **implemented** settings/trigger -> durable job -> shared command -> commit/result/delivery flow, and issued/live read contracts -> channel/document renderers. Show retry/unknown/failure boundaries, not an aspirational system presented as working code.

Update the phase map with real implementation/report/test links and evidence-supported G19/G20 status. The final response must lead with the verified outcome, link deliverables, summarize important policy/job/financial/document acceptance results, state blocked gates/platform limitations, and identify whether Phase 7 is complete or partially complete. No deployment, actual customer messaging, or historical repair should be implied by local synthetic verification.

## 8. Quality control and self-verification

- Trace G19/G20 to every affected actual policy, job, delivery, action, view, and renderer; a correct new endpoint or settings UI does not close an old bypass.
- Verify event/batch/manual replay and settings/version semantics preserve source economic identity, approved terms, financial recognition, and actual payment evidence. Do not alter independent supplier/customer/portal scopes through a channel adapter.
- Compare immutable issued amounts and current settlement/as-of values independently. Correct totals in one renderer cannot justify line hiding, stale remaining values, or contradictory paid/delivery status elsewhere.
- Inspect provider return values, missing contacts, failed persistence, partial jobs, timeout/unknown sends, restart/catch-up, stale UI requests, and compound actions. No broad catch or optimistic label may convert those cases into unsupported success.
- Check settings/audit/job history and true initiating/service identity. Financial audit must remain durable and atomic where required; notification and observational logs are separate evidence.
- Recheck all channel mappings for supported statuses, signed/zero/null amounts, currencies, dates, response shapes, permissions, and download byte handling. Avoid type casts masking divergent server/mobile/MCP contracts.
- Validate real browser actions and representative document rendering with existing design/localization/accessibility patterns. Preserve user intent and safe recoverability; do not expand into an unrelated design-system migration.
- Run relevant regression/type/lint/Prisma/client checks and inspect the final diff for scope, private data, accidental workspace-settings changes, or unrequested schedules/external side effects. Fix caused defects and rerun affected checks.
- Validate report links, diagrams, execution modes, gap coverage, and final claims against actual evidence. Required PostgreSQL, browser/PDF, or supported native-platform gates remain blocked if unavailable; another kind of test cannot silently substitute.

## 9. Completion enforcement

Phase 7 is fully complete only when every mandatory applicable gate below is satisfied:

- [ ] Actual Phase 1-6 accounting, schema, command, billing/settlement, bank/reporting, identity, and audit prerequisites are verified without invented completion or approved policy.
- [ ] G19/G20 and immediate G23/channel dependencies have source-linked connected implementation and direct acceptance evidence.
- [ ] Automation settings persist and read correctly across the supported runtime, expose failures, honor intended flag/terms interactions, and do not silently re-enable financial work.
- [ ] Event/batch/manual financial actions share canonical commands and economic identities; cash-mode/status labels do not manufacture payment or duplicate billing.
- [ ] Intended jobs have supported schedules/authorization, bounded execution, durable occurrence/progress/outcomes, and verified replay/catch-up/restart/concurrency behavior.
- [ ] Partial/overdue collection and reminders use correct residuals, dates, settings, and suppression; due-state truth is independent of contact/provider success.
- [ ] Issue/send/accept/deliver/fail/unknown outcomes and resend attempts are distinguishable with preserved evidence and realistic external guarantees.
- [ ] Official financial representations use the same issued snapshot and explicit live settlement/as-of contract without hidden read writes, filtered billed lines, or repricing.
- [ ] Current supported web/mobile/MCP creation, payment/refund/reversal, supplier, banking/report, and download actions use compatible validated contracts with true actor and permissions.
- [ ] UI/cache/compound/bulk/timeout failures have truthful committed outcomes and usable retry/recovery without duplicate financial effects.
- [ ] Document ownership/access, signed/zero/null amounts, currencies, localization, responsive/keyboard behavior, and actual PDF content/rendering are verified for the supported scope.
- [ ] Real PostgreSQL job/replay/rollback/recovery and migration gates pass; relevant API/browser/PDF/mobile/MCP/regression/Prisma/client/type/lint checks pass or leave the exact required completion gate visibly unmet.
- [ ] All six capability deliverables and six top-level acceptance criteria have persistent implementation and validation evidence rather than settings labels or mock-only claims.
- [ ] Policy/job/channel/document contracts, legacy exceptions, unexecuted platform checks, Phase 8 prerequisites, and evidence-based G19/G20/phase status are linked from the phase map.
- [ ] No historical monetary rewrite, fabricated receipt/delivery proof, unrelated refactor, shared-settings damage, unrequested deployment, live notification, or actual money movement is included.

Continue until the authorized implementation and validation are complete. Fix failed outcomes and verify the financial/document behavior rather than stopping at a plausible screen or cron response. Finish independent work when blocked, but do not bypass unresolved policies or mandatory environment checks. If a required gate remains unmet, report **partially complete** with exact remaining actions. A prompt, route, setting, status flag, generated PDF object, mocked delivery, diagram, or deferred note is not evidence that automation and caller parity are correct.
