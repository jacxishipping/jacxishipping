# Shipment invoicing, financials, billing, and ledger map

Investigation date: 2026-11-29. Source revision: `27aa6e4`.

This is a map of the implemented behavior, including its gaps. It covers shipment intake and pricing, dispatch/container/transit costs, customer invoices and receipts, company payables and settlements, bank imports, transfers, portal finance, operating expenses, reports, and the principal web/mobile/MCP entry points.

The investigation used source, schema, migration history, existing tests, and 14 dependency-free checks executing actual source with mocked adapters. It did not connect to a database, inspect customer records, call payment/bank providers, or post financial transactions. Production exposure and affected monetary amounts remain unmeasured. Application behavior was not changed.

## 1. Main conclusion

The system currently has several overlapping financial records rather than one consistently reconciled accounting flow:

1. **Operational facts:** shipment prices, price-list snapshots, and dispatch/container/transit expenses.
2. **Billing facts:** shipment charges, invoice lines, invoice totals, and invoice statuses.
3. **Customer account facts:** customer debits, receipt credits, and separate shipment allocation credits.
4. **Company account facts:** supplier/company credits, payout debits, and settlement metadata.
5. **Other financial facts:** imported bank transactions, portal-only accounts, transfers, and office expenses.

Some actions update several of these together, while others update only one. An invoice being `PAID` does not reliably mean its customer debt was settled. A supplier charge being marked settled does not reliably mean it was fully paid. Financial reports consume different combinations of these records.

The most urgent confirmed gaps are duplicate container billing, inconsistent invoice payment posting, incorrect refund accounting, unallocated carrier settlements, incorrect FX snapshots, and contradictory profit calculations. See [the gap register](#8-gap-register).

### Terminology and signs

In this codebase, a `Company` is a dispatch, shipping, or transit counterparty. Its ledger is a counterparty subledger; it is not a general ledger for JACXI's own cash, revenue, expenses, and equity. See [company model](../prisma/schema.prisma#L942).

| Record | DEBIT | CREDIT | Stored balance |
| --- | --- | --- | --- |
| Customer ledger | Increases customer debt / consumes customer credit | Receipt, compensation, or adjustment reducing debt | Debits minus credits; positive means customer owes JACXI |
| Company ledger | Payment/adjustment reducing the amount payable to the company | Supplier service/expense charge increasing the amount payable | Debits minus credits; negative normally means JACXI owes the company |
| Portal customer ledger | Increases portal customer's debt | Reduces portal customer's debt | Separate balance within one portal/customer |

The [customer balance helper](../src/lib/user-ledger.ts#L11) excludes allocation-only credits and removed bank imports. The [company balance helper](../src/lib/company-ledger.ts#L10) sums every company entry. The [portal helper](../src/lib/partner-portal-ledger.ts#L10) sums portal entries separately.

## 2. Overall system map

Solid arrows represent implemented writes or consumption. Dotted arrows identify incomplete or inconsistent connections, not additional database foreign keys.

```mermaid
flowchart TD
    Intake[Shipment intake and edits] --> S[Shipment prices and ownership]
    Rates[Company price lists] --> Lifecycle[Dispatch and container assignment]
    Lifecycle --> Snapshot[Price-list snapshot and staged charges]
    S --> Materialize[Materialize shipment charges]
    Snapshot --> Charges[ShipmentCharge]

    Ops[Dispatch / container / transit expenses] --> UL[Customer LedgerEntry DEBIT]
    Ops --> CL[CompanyLedgerEntry CREDIT]
    Ops --> Legacy[Append line to existing shipment invoice]
    UL --> Materialize
    Ops --> Shared[Aggregate container expense allocation]
    Shared --> Materialize
    Materialize --> Charges
    Manual[Manual billing charge] --> Charges
    Damage[Damage and compensation] --> UL
    Damage --> CL
    Damage --> Materialize
    Charges --> Generate[Shipment or container invoice generation]
    Generate --> INV[UserInvoice and InvoiceLineItem]
    Legacy --> INV

    Receive[Record customer payment] --> Payment[Payment]
    Receive --> Receipt[Customer ledger CREDIT]
    Receive --> ShipAlloc[Allocation-only shipment CREDIT]
    Receive --> InvAlloc[PaymentAllocation]
    InvAlloc --> INV
    Receive --> S
    Receive --> Charges
    INV --> MarkPaid[Mark invoice paid]
    MarkPaid -. G02 inconsistent receipt posting .-> Receipt

    CL --> Settle[Carrier settlement payout]
    Settle --> CD[Company ledger DEBIT]
    Settle -. G12 no monetary allocation bridge .-> CL

    Bank[CSV / Plaid / Finicity] --> UL
    Bank --> Recon[BankReconciliation: partial coverage]
    Recon -. G16 no complete receipt matching flow .-> Payment

    Vendor[ContainerInvoice supplier document] -. G24 no posting bridge .-> CL
    Portal[Portal payment and ledger] -. Separate by design .-> UL
    Opex[Office expenses / recurring / budgets] --> OpexStats[Operating expense statistics]

    INV --> Reports[Financial / aging / profit reports]
    S --> Reports
    UL --> Reports
    CL --> Reports
    Ops --> Reports
    OpexStats -. G24 no consolidated P and L .-> Reports
```

### Main entry points

| Area | UI / caller | API / core implementation |
| --- | --- | --- |
| Shipment financials | [Shipment financials tab](../src/components/shipments/ShipmentFinancialsTab.tsx) | [Shipment detail](../src/app/api/shipments/[id]/route.ts), [individual expense posting](../src/app/api/ledger/expense/route.ts) |
| Shipment billing | [Shipment billing tab](../src/components/shipments/ShipmentBillingTab.tsx#L308) | [Charges and materialization](../src/app/api/shipments/[id]/charges/route.ts), [charge review](../src/app/api/shipments/[id]/charges/[chargeId]/route.ts) |
| Customer invoices | [Invoice list](../src/app/dashboard/invoices/page.tsx), [invoice detail](../src/app/dashboard/invoices/[id]/page.tsx) | [Invoice generation](../src/app/api/invoices/generate/route.ts), [invoice mutation](../src/app/api/invoices/[id]/route.ts), [bulk mutation](../src/app/api/bulk/invoices/route.ts) |
| Customer receipts | [Record payment](../src/app/dashboard/finance/record-payment/page.tsx#L350) | [Payment posting](../src/app/api/ledger/payment/route.ts) |
| Customer accounts | [Customer ledger](../src/app/dashboard/finance/ledger/page.tsx), [admin customer ledgers](../src/app/dashboard/finance/admin/ledgers/page.tsx) | [Ledger listing/posting](../src/app/api/ledger/route.ts), [entry mutation](../src/app/api/ledger/[id]/route.ts), [account summaries](../src/app/api/ledger/summary/route.ts) |
| Company accounts | [Company finance detail](../src/app/dashboard/finance/companies/[id]/page.tsx) | [Company ledger](../src/app/api/finance/companies/[id]/ledger/route.ts), [company settlements](../src/app/api/finance/companies/[id]/settlements/route.ts) |
| Transfers | [Transfer screen](../src/app/dashboard/finance/transfers/page.tsx) | [Transfer API](../src/app/api/finance/transfers/route.ts), [transfer implementation](../src/lib/ledger-transfer.ts) |
| Bank imports | [Banking screen](../src/app/dashboard/finance/banking/page.tsx) | [Customer CSV import](../src/app/api/ledger/import-bank-csv/route.ts), [company CSV import](../src/app/api/finance/companies/[id]/ledger/import-bank-csv/route.ts), [Plaid sync](../src/lib/financial/plaidSync.ts), [Finicity sync](../src/lib/financial/finicitySync.ts) |
| Operating expenses | [Office expenses](../src/app/dashboard/finance/office-expenses/page.tsx) | [Expense API](../src/app/api/finance/office-expenses/route.ts), [recurring processor](../src/lib/recurring-expenses.ts), [budgets](../src/lib/expense-budgets.ts) |
| Reporting | [Financial reports](../src/app/dashboard/finance/reports/page.tsx), [aging screen](../src/app/dashboard/finance/reports/aging/page.tsx#L74) | [Financial report API](../src/app/api/reports/financial/route.ts), [due aging](../src/app/api/reports/due-aging/route.ts) |
| Mobile | [Mobile finance API adapter](../mobile/src/api/finance.ts) | Reuses company, customer-ledger, banking, and older reporting endpoints |
| MCP / assistant operations | [MCP data provider](../mcps/jacxishipping/src/data-provider.ts#L3440) | Contains its own expense-posting transaction, in addition to the web handlers |

## 3. Data relationships and missing links

The following ER diagram shows declared relations. Metadata/reference-based links are listed separately because they have different integrity guarantees.

```mermaid
erDiagram
    User ||--o{ Shipment : owns
    User ||--o{ LedgerEntry : has
    Shipment o|--o{ LedgerEntry : optional_scope
    User ||--o{ UserInvoice : billed
    Shipment o|--o{ UserInvoice : direct_scope
    Container o|--o{ UserInvoice : container_scope
    UserInvoice ||--o{ InvoiceLineItem : contains
    Shipment o|--o{ InvoiceLineItem : optional_scope
    Shipment ||--o{ ShipmentCharge : produces
    User ||--o{ ShipmentCharge : owes
    UserInvoice o|--o{ ShipmentCharge : linked_document
    ShipmentCharge o|--o{ InvoiceLineItem : source_charge
    User ||--o{ Payment : pays
    Shipment ||--o{ Payment : required_primary_shipment
    UserInvoice o|--o{ Payment : optional_direct_invoice
    Payment ||--o{ PaymentAllocation : allocates
    UserInvoice ||--o{ PaymentAllocation : receives
    Company ||--o{ CompanyLedgerEntry : has
    Company o|--o{ Shipment : shipping_company
    Company o|--o{ Dispatch : performs
    Company o|--o{ Container : operates
    Company ||--o{ TransitEvent : performs
    Dispatch ||--o{ DispatchExpense : costs
    Container ||--o{ ContainerExpense : costs
    Transit ||--o{ TransitExpense : costs
    Container ||--o{ ContainerDamage : records
    Shipment ||--o{ ContainerDamage : affected
    Container ||--o{ ContainerInvoice : vendor_documents
    LedgerEntry o|--o{ BankReconciliation : matched_entry
    UserInvoice o|--o{ BankReconciliation : optional_invoice
    RecurringExpense o|--o{ OfficeExpense : generates
    PartnerPortal ||--o{ PartnerCustomer : owns
    PartnerCustomer ||--o{ PartnerPortalPaymentRecord : pays
    PartnerCustomer ||--o{ PartnerPortalLedgerEntry : has
    PartnerPortalPaymentRecord o|--o{ PartnerPortalLedgerEntry : receipt_entry
    Shipment o|--o{ PartnerPortalLedgerEntry : optional_scope
```

Sources: [payment/allocation models](../prisma/schema.prisma#L450), [invoice/charge models](../prisma/schema.prisma#L668), [line/ledger/company models](../prisma/schema.prisma#L877), [portal models](../prisma/schema.prisma#L1091), and [bank/operating-expense/transfer models](../prisma/schema.prisma#L1676).

| Relationship | Current implementation | Consequence |
| --- | --- | --- |
| Customer ledger entry to invoice | `metadata.invoiceId`, `invoiceNumber`, `invoiceLineItemId`, and/or matching description and amount | No relational guarantee that the ledger debt belongs to exactly one invoice |
| Customer ledger entry to payment | Main receipt stores `metadata.paymentId`; allocations store `parentEntryId` | Deleting a receipt need not reverse its payment or invoice allocations |
| Customer expense to company expense | `shipment-expense:{entryId}` and/or `linkedUserExpenseEntryId` | String links can be stale, missing, or incorrectly matched |
| Company entry to shipment or operational expense | JSON IDs and reference prefixes | No shipment/expense foreign key or enforced allocation total |
| Shipment charge to operational source | `sourceType` and `sourceId`, indexed but not unique | Find-then-create materialization can duplicate a source under concurrency |
| Invoice line to charge | Real optional `chargeId` foreign key | Improvement over string matching, but direct-appended lines do not consistently use it; the same charge is not restricted to one active invoice line |
| Company payout to payable charges | JSON `settledEntryIds` and boolean `settled` | No amount per allocation, partial-settlement balance, or enforced payout conservation |
| Transfer to posted entries | Plain string ID fields | No foreign keys protecting the transfer's posting pairs |
| Vendor document to company payable | No direct relation | Recording a vendor invoice is not equivalent to posting a payable |
| Bank match to company entry or payment | No such relation in `BankReconciliation` | The model cannot directly reconcile a carrier payout or a receipt record |

Linking helpers: [company expense references](../src/lib/company-ledger-links.ts#L6) and [legacy invoice/ledger matching](../src/lib/invoice-ledger-sync.ts#L9).

## 4. Transaction and posting map

### 4.1 Intake, pricing, and operational charges

| Trigger | Customer ledger | Company ledger | Billing / invoice | Important behavior |
| --- | --- | --- | --- | --- |
| Create purchase-and-shipping shipment | Purchase-price DEBIT, posted after intake transaction | None | Optional per-shipment `PENDING` invoice with purchase line | `CASH` sets shipment `COMPLETED`; creation does not also record a receipt |
| Edit purchase price, service type, or owner | No corresponding financial synchronization in this handler | None | No matching document synchronization | Existing debt can remain with old amount/customer |
| Assign through dispatch/container workflow | No price-list DEBIT | No price-list supplier CREDIT | Price-list system charges and pricing snapshot | Price is split 30% dispatch / 70% shipping; these are customer billing charges |
| Add individual shipment expense | Customer DEBIT for selling amount | Optional supplier CREDIT for independently supplied company amount | Ledger-backed charge plus a legacy appended invoice line if an invoice exists | Web path defaults company posting on |
| Add dispatch expense | Allocated customer DEBITs | Supplier CREDIT | Append lines to existing shipment invoices; charges materialized later | Update/delete paths replace ledger effects |
| Add container expense | Allocated customer DEBITs | Supplier CREDIT | Append invoice lines; materialization also creates aggregate container allocation charge | Main duplicate-source problem, G01 |
| Add transit expense | Allocated customer DEBITs | Latest transit-event company's CREDIT | Append lines; ledger-backed charges materialized later | Transit event identifies the supplier context |
| Add manual billing charge | None | None | `ShipmentCharge` only | Approval does not itself post receivable debt |
| Materialize shipment field charges | None | None | Purchase, primary service, insurance, shared container expense, and negative compensation charges | Happens during generation or opt-in billing GET |
| Record `WE_PAY` container damage | Customer CREDIT | None | Negative line on active shipment invoice; negative charge on later materialization | Customer compensation is recorded in two representations |
| Record `COMPANY_PAYS` damage | None | Supplier CREDIT | Informational zero-amount invoice line | Supplier sign/meaning requires business confirmation, G21 |

Sources: [intake](../src/app/api/shipments/route.ts#L440), [purchase posting](../src/lib/shipment-purchase-price.ts#L17), [shipment edits](../src/app/api/shipments/[id]/route.ts#L720), [price-list lifecycle](../src/lib/shipment-price-list-lifecycle.ts#L206), [shipment expenses](../src/app/api/ledger/expense/route.ts#L166), [dispatch expenses](../src/app/api/dispatches/[id]/expenses/route.ts#L62), [container expenses](../src/app/api/containers/[id]/expenses/route.ts#L183), [transit expenses](../src/app/api/transits/[id]/expenses/route.ts#L182), [manual billing](../src/app/api/shipments/[id]/charges/route.ts#L430), [system charge materialization](../src/lib/billing/container-shipment-charge-materialization.ts#L75), and [damage posting](../src/app/api/containers/[id]/damages/route.ts#L131).

The legacy [shipping-fare helper](../src/lib/shipment-shipping-fare.ts#L23) and [shipment-damage helper](../src/lib/shipment-damage.ts#L22) define paired posting behavior but have no callers in the searched source, mobile, MCP, or script code. Their presence does not prove those postings occur in the live workflow.

### 4.2 Normal expense creation versus invoice generation

```mermaid
sequenceDiagram
    actor Staff
    participant API as Expense API
    participant Customer as Customer ledger
    participant Company as Company ledger
    participant Charge as Shipment charges
    participant Invoice as Customer invoice

    Staff->>API: Add shipment expense: customer 150, company 100
    API->>Customer: DEBIT 150 with pendingInvoice=true
    API->>Charge: APPROVED ledger-backed charge 150
    API->>Company: CREDIT 100 linked by entry ID
    API->>Invoice: Append legacy line 150 if active shipment invoice exists
    Note over Customer,Invoice: Generation is not what initially posts this receivable
    Staff->>API: Generate shipment or container invoice
    API->>Charge: Materialize operational and system charges
    API->>Charge: Select APPROVED charges with no invoice
    API->>Invoice: Create or refresh document and charge-linked lines
    API->>Charge: Set INVOICED and invoiceId
    Note over Customer,Company: Generation does not reconcile customer debt or supplier cost
```

### 4.3 Invoice generation paths

There are three materially different paths:

1. **Intake auto-invoice:** [shipment creation](../src/app/api/shipments/route.ts#L504) creates a `PENDING` per-shipment invoice directly, initially containing purchase price if present. It does not use the charge selection pipeline.
2. **Manual shipment/container generation:** [generation API](../src/app/api/invoices/generate/route.ts#L62) materializes charges, groups targets by customer, refreshes a `DRAFT`/`PENDING` document or creates a new `DRAFT`, and marks selected charges `INVOICED`. It can create `SUP` supplemental or `CRN` negative documents when a same-scope issued invoice exists. Optional email changes status to `SENT`.
3. **Completion automation:** [auto-invoice service](../src/lib/services/auto-invoice.ts#L30) creates new container/customer documents from approved charges, using `PAID` when all relevant shipments are completed cash shipments and `PENDING` otherwise. The batch launcher only chooses containers having at least one completed cash shipment.

Manual generation's existing-invoice lookup distinguishes direct shipment invoices from container-wide invoices. Their charge pool is shared, while intake-created raw lines are not charge-linked. Document deduplication is therefore not a single global rule. `reversedInvoiceId` exists in the schema, but generation records the related invoice number in notes/audit metadata rather than setting a relational credit application.

### 4.4 Status lifecycle

This diagram summarizes the single-invoice transition table and the refund endpoint. Bulk and automation paths do not consistently use this state machine.

```mermaid
stateDiagram-v2
    [*] --> DRAFT
    [*] --> PENDING: Intake or completion automation
    DRAFT --> PENDING
    DRAFT --> SENT
    DRAFT --> VOID
    DRAFT --> CANCELLED
    PENDING --> SENT
    PENDING --> PAID
    PENDING --> PARTIALLY_PAID
    PENDING --> OVERDUE
    PENDING --> VOID
    PENDING --> CANCELLED
    SENT --> PAID
    SENT --> PARTIALLY_PAID
    SENT --> OVERDUE
    SENT --> VOID
    SENT --> REFUNDED
    OVERDUE --> PAID
    OVERDUE --> PARTIALLY_PAID
    OVERDUE --> VOID
    OVERDUE --> REFUNDED
    PARTIALLY_PAID --> PAID
    PARTIALLY_PAID --> OVERDUE
    PARTIALLY_PAID --> VOID
    PARTIALLY_PAID --> REFUNDED
    PAID --> PARTIALLY_PAID: Partial refund endpoint
    PAID --> REFUNDED
    PAID --> VOID
    REFUNDED --> VOID
    VOID --> [*]
    CANCELLED --> [*]
```

Source: [transition table](../src/lib/billing/invoice-status.ts#L9), [single mutation](../src/app/api/invoices/[id]/route.ts#L797), and [refund implementation](../src/app/api/invoices/[id]/refund/route.ts#L122). A status edge describes allowed code behavior, not proof of a complete accounting reversal.

Charge states are a separate lifecycle: `DRAFT` / `PENDING_APPROVAL` -> `APPROVED` -> `INVOICED` -> `PAID`, with `DISPUTED` and `VOID` alternatives. Charge release from mutable invoices is supported by [mutable invoice synchronization](../src/lib/billing/shipment-charges.ts#L637). Invoice payment and shipment completion also bulk-update charge states, sometimes without respecting that review lifecycle.

## 5. Customer payments and company settlements

### 5.1 Customer receipt path

[Record payment](../src/app/api/ledger/payment/route.ts#L76) does the following:

1. Validates selected shipments belong to the customer.
2. Calculates shipment/category debt from shipment-linked ledger entries.
3. Creates one `Payment`, one account-level receipt CREDIT, and allocation-only shipment CREDITs.
4. Updates shipment payment status and some charge statuses.
5. For `EXPENSES` only, separately chooses candidate invoices and writes `PaymentAllocation` rows and invoice paid amounts.
6. Recalculates the customer account balance, excluding allocation-only credits.

```mermaid
flowchart TD
    Receipt[Customer receipt amount] --> P[Payment row with first selected shipment]
    Receipt --> Root[Account-level CREDIT: affects customer balance once]
    Root --> SA[Shipment category allocations]
    SA --> Child[Shipment CREDIT with isPaymentAllocation=true]
    Child --> Due[Shipment remaining due and paymentStatus]
    Child -. Excluded from account balance .-> Balance[Customer running balance]
    Root --> Balance

    Receipt --> Category{Payment category}
    Category -->|PURCHASE_PRICE| NoInvoice[No invoice allocation]
    Category -->|EXPENSES| Candidates[Invoices selected independently by shipment or container]
    Candidates --> PA[PaymentAllocation and invoice amountPaid]
    PA --> Status[Set PAID only on full settlement]

    SA -. G06 no enforced equality by shipment and invoice .-> PA
    Candidates -. G06 PARTIALLY_PAID excluded .-> Missing[Existing partial invoice can be skipped]
    NoInvoice -. G05 purchase is still on invoices .-> InvoicePurchase[Invoice purchase balance remains open]
```

`PaymentAllocation` is an invoice allocation, while the allocation-only ledger entries are shipment allocations. Neither is a replacement for the other. There is no schema-enforced allocation connecting a particular receipt amount, invoice line, shipment charge, and supplier charge.

### 5.2 Marking an invoice paid

The [invoice mutation handler](../src/app/api/invoices/[id]/route.ts#L970) first commits invoice status and `amountPaid = total`. It then starts a separate accounting phase:

- Excludes purchase-price lines from its ledger-relevant total.
- Sums **all** pending customer expense DEBITs across the invoice's shipment IDs.
- Tags those existing debits as no longer pending.
- Posts a new DEBIT only for the non-expense remainder.
- Creates a receipt CREDIT and `Payment` only for that remainder after using available credit.
- Marks shipments completed and invoice charges paid.

This is not equivalent to recording a receipt for the invoice's outstanding balance. For an invoice entirely made of already posted expenses, the non-expense remainder is zero, so the invoice can become paid without any payment reducing the debt. See G02 and verification V03.

### 5.3 Company settlement path

The [settlement handler](../src/app/api/finance/companies/[id]/settlements/route.ts#L124) chooses company CREDIT entries, marks their metadata `settled=true`, then creates one company DEBIT payout and recalculates company balance. The request independently supplies base amount, payout currency, rate, and payout amount.

[Shipment company-payment status](../src/lib/company-payment-status.ts#L16) uses a different rule: CREDITs count as charges; only DEBITs with `isCompanyPayment=true` count as paid. Settlement payouts carry `isSettlement`, and their selected payable IDs are not expanded into per-shipment payout allocations.

### 5.4 Transfers and portal payments

[Inter-ledger transfers](../src/lib/ledger-transfer.ts#L145) post a source DEBIT and destination CREDIT, record both IDs, and recalculate the two account balances. They do not create customer receipts or invoice allocations. Currency is stored on the transfer record but the ledgers do not carry currency columns. Cancellation deletes the original entries rather than preserving reversing entries.

[Portal payments](../src/app/api/partner-portals/[portalId]/finance/[customerId]/payments/route.ts#L110) create `PartnerPortalPaymentRecord` and portal CREDIT entries with explicit `portalOnly=true`. They do not settle the main `Payment`, `UserInvoice`, or customer ledger. This is an intentional boundary in code, not automatically a defect; operational users need to understand which creditor collected the payment.

## 6. Banking, documents, and reporting map

```mermaid
flowchart LR
    CSV[Customer CSV import] --> NewCustomer[New customer ledger entry]
    Plaid[Plaid transaction sync] --> NewCustomer
    Finicity[Finicity transaction sync] --> NewCustomer
    CSV --> R[BankReconciliation]
    Plaid --> R
    Finicity --> Link[PlaidSyncedTransaction linkage]
    CompanyCSV[Company CSV import] --> NewCompany[New company ledger entry]
    R -. Missing business reconciliation .-> Receipt[Existing receipt or payout]
    NewCustomer --> Account[Stored customer balance]
    NewCompany --> Payable[Stored company balance]

    StoredInvoice[Stored invoice and lines] --> PDF[Official invoice PDF]
    StoredInvoice --> List[Invoice list]
    StoredInvoice --> Detail[Invoice detail GET]
    LedgerMatch[Description / amount ledger matching] --> Detail
    Detail --> Display[Filtered lines and recomputed displayed total]

    CustomerInvoice[Customer invoices] --> AR[Invoice AR and cash forecast]
    ShipmentLedger[Shipment ledger and paymentStatus] --> Aging[Older due-aging UI]
    CustomerInvoice --> Profit[Financial summary / P and L]
    ShipmentPrices[Shipment prices] --> Profit
    CompanyEntries[Company ledger entries] --> Profit
    ContainerCosts[Container expenses] --> Profit
    VendorDocs[ContainerInvoice] --> Dashboard[General analytics revenue]
```

### Document types

| Document | Meaning / storage | Accounting effect |
| --- | --- | --- |
| Official customer invoice | `UserInvoice` and `InvoiceLineItem` | Generation alone does not consistently post the customer receivable |
| Supplier/container invoice | `ContainerInvoice`, vendor name, optional attachment | [Creation](../src/app/api/containers/[id]/invoices/route.ts#L84) does not post a company payable or container expense |
| Shipment receipt PDF | Built from current shipment and ledger data | [Local receipt action](../src/app/dashboard/shipments/[id]/page.tsx#L821) generates a reference document; no stored official invoice/payment is created |
| Official invoice PDF | Server-rendered from persisted invoice and lines | [PDF route](../src/app/api/invoices/[id]/pdf/route.tsx#L40) does not apply the filtering/recalculation performed by invoice detail GET |
| Portal statements / payment records | Portal customer scope | Main JACXI customer balances remain separate |

### Reports use different financial bases

| Report | Actual basis | Principal inconsistency |
| --- | --- | --- |
| [General analytics](../src/app/api/analytics/route.ts#L46) | Paid `ContainerInvoice.amount` for revenue | Supplier/container documents are used where other reports use customer invoices |
| [Financial summary](../src/app/api/analytics/financial-summary/route.ts#L31) | All customer invoice line amounts minus container expense amounts | Includes draft/void/cancelled/refunded lines; invoice-level discount/tax not reflected in line sum; incomplete costs |
| [Profit margins](../src/app/api/analytics/profit-margins/route.ts#L49) | Customer invoice lines less shipment purchase price and container expense | Uses a different cost definition; also lacks invoice-status exclusion |
| [Container P&L](../src/app/api/reports/container-pl/route.ts#L89) | Active invoice totals **plus** shipment fares | Can count already-invoiced shipping revenue twice; cost set omits several supplier/operating costs |
| [Company P&L](../src/app/api/reports/company-pl/route.ts#L72) | Shipment fares **plus** company credits minus company debits | Payables increase reported profit; paying them reduces profit; shipment revenue is not period-filtered like ledger movement |
| [Shipment-wise finance](../src/app/api/reports/financial/route.ts#L283) | Shipment price minus customer entries tagged as expenses | Customer selling charges are treated as costs; expense DEBITs are excluded from its `totalCharged`/`amountDue` calculation |
| [Account summaries](../src/app/api/ledger/summary/route.ts#L21) | Raw debits/credits plus last stored balance | Does not exclude allocation-only credits or removed imports like the canonical balance helper does |
| [Invoice AR aging](../src/app/api/reports/ar-aging/route.ts#L32) | Overdue invoices in `PENDING/SENT/OVERDUE`, less `amountPaid` | Excludes `PARTIALLY_PAID`, future due amounts, and invoices without a due date |
| [Analytics AR aging](../src/app/api/analytics/ar-aging/route.ts#L31) | `PENDING/OVERDUE` invoice totals | Excludes `SENT/PARTIALLY_PAID` and ignores paid amount |
| [Cash-flow forecast](../src/app/api/reports/cash-flow/route.ts#L38) | Future-due `PENDING/SENT/OVERDUE` invoices less paid amount | Excludes partial invoices; it is a receipt forecast, not full cash flow with supplier/office payouts |
| [Due-aging screen's API](../src/app/api/reports/due-aging/route.ts#L27) | Pending shipments and shipment-linked net ledger amounts | Only direct shipment invoices supply dates; future invoice dates fall back to shipment age; container invoices are not joined through their lines |
| [Office expense statistics](../src/app/api/finance/office-expenses/stats/route.ts#L42) | Office expense amounts by period/category/vendor | Independent from shipping P&L; totals combine statuses and currencies without a consolidated policy |

## 7. Reconciliation rules the system needs

These are target accounting rules, not claims that the current code enforces them. Apply them in a common base currency and distinguish cash refunds from price credits.

| Rule | Required comparison |
| --- | --- |
| Invoice arithmetic | Sum persisted line amounts minus discount plus tax equals persisted total and the displayed/PDF total |
| Receipts | Each confirmed receipt affects the customer balance exactly once and has a stable payment identity |
| Invoice settlement | Paid amount equals applied receipts/available credit minus refunded or reversed applications; remaining equals outstanding debt |
| Allocation conservation | Applied invoice amounts plus unapplied customer credit equals the usable receipt amount; shipment applications agree with their invoice lines |
| Source uniqueness | One operational source and shipment allocation produces one active billable economic amount |
| Cost independence | Customer selling price changes do not change independently agreed supplier cost |
| Company payable | Sum supplier charges less allocated payouts/credits equals the unsettled supplier amount |
| Cancellation / refund | Document reversal, payment reversal, and cash repayment have distinct, auditable postings |
| Status derivation | Shipment completion and invoice/charge payment states derive from reconciled open amounts, with an explicit credit-release policy |
| Currency | Every posting has original and base amounts and a rate with a single documented direction and adequate precision |
| Profit | Recognized selling revenue minus supplier costs, compensation, and operating expenses; customer receipts and supplier payments do not create or erase accrual profit |
| Balance consistency | Ledger screen, exports, summaries, and mutation paths use identical allocation/removal exclusions and deterministic ordering |

## 8. Gap register

Evidence levels: **R** = reproduced by executing source with mocked adapters; **S** = confirmed by source/schema/caller tracing; **B** = boundary or business-policy decision. Reproduction is not a live PostgreSQL or browser integration test.

### G01 - Critical: one container expense can be billed twice [R]

**Trigger:** Add a container expense, then materialize/generate charges. [Expense posting](../src/app/api/containers/[id]/expenses/route.ts#L237) creates customer allocation DEBITs. [Materialization](../src/lib/billing/container-shipment-charge-materialization.ts#L80) converts those debits into ledger-backed charges, then also creates a [container aggregate allocation charge](../src/lib/billing/container-shipment-charge-materialization.ts#L170).

**Result:** One $100 expense on one shipment creates $200 of approved billable charges from `LEDGER_ENTRY` and `CONTAINER_ALLOCATION`. Both qualify for generation. Similar overlap is possible when legacy shipping-fare debits coexist with a non-price-list primary-service field charge, or when MCP creates both a shipment debit and a container expense.

**Required correction:** Give the economic source/allocation a stable identity and choose one materialization path. Reconcile historical duplicates before invoice regeneration. Acceptance: a $100 shared expense produces exactly $100 across all customer invoices, including after repeated materialization.

### G02 - Critical: invoice PAID can leave customer debt unpaid [R]

**Trigger:** Mark an invoice of $100 already-posted pending expenses paid. [The first transaction](../src/app/api/invoices/[id]/route.ts#L970) sets paid amount to full total. [The accounting phase](../src/app/api/invoices/[id]/route.ts#L1097) subtracts pending expense totals when deciding how much receipt to create.

**Result:** Invoice paid amount becomes $100; customer debt remains $100; no `Payment` is created. Additionally, status/amount changes and posting run in separate transactions: a later failure returns 500 after the paid status already committed. Merely issuing an invoice does not solve the missing receipt.

**Required correction:** One atomic settlement operation based on actual receipt/credit applications and outstanding balance. Acceptance: an expense-only invoice, a mixed invoice, a deposit-funded invoice, and a failure after validation all preserve invoice/ledger/allocation agreement.

### G03 - Critical: refunds have incorrect direction, limits, and replay behavior [R]

[Refund code](../src/app/api/invoices/[id]/refund/route.ts#L84) limits each refund to invoice total rather than refundable amount received, posts a CREDIT, and then reduces `amountPaid`. A receipt already posted CREDIT; a cash repayment/reversal of that receipt must not grant another receipt CREDIT. If the intent is a price credit, reducing payment received is also the wrong operation.

The idempotency lookup [uses `userId: ''`](../src/app/api/invoices/[id]/refund/route.ts#L47), and the handler never writes a refund `Payment` that lookup could find. It does not reverse `PaymentAllocation` rows or synchronize shipment/charge payment state. Full-refund detection compares the latest request to total rather than cumulative net refunds.

**Examples:** An invoice with total $1,000 and only $100 paid accepts a $500 refund. Repeating the same $20 refund key creates two credits. Two partial requests totaling a full refund need not produce `REFUNDED`.

**Required correction:** Separate cash refunds from credit notes; cap by net refundable receipts; persist a unique refund identity and applications; reverse accounting and statuses atomically.

### G04 - High: different status-changing APIs perform different accounting [R/S]

[Bulk `updateStatus`](../src/app/api/bulk/invoices/route.ts#L60) writes status only. A $100 invoice can become `PAID` with `amountPaid=0`, `amountRemaining=100`, unchanged charges, and no payment. It bypasses the [single-invoice transition rules](../src/lib/billing/invoice-status.ts#L9).

Direct [PATCH `REFUNDED`/`VOID`](../src/app/api/invoices/[id]/route.ts#L1010) differs from the refund endpoint: void releases non-paid charges but posts no reversal, and direct refunded status does not create a refund receipt/application. Paid charges are retained during release. Tax/discount can also still be patched on settled invoices because the guard only restricts line-item operations.

**Required correction:** Route all financial state transitions, including bulk operations and automation, through the same accounting commands. Status should reflect their resulting balances.

### G05 - High: purchase debt is invoiced but purchase payments skip invoice settlement [S]

Purchase price is a [system billable charge](../src/lib/billing/container-shipment-charge-materialization.ts#L113) and can also be an intake invoice line. However, the [receipt endpoint explicitly skips all invoice allocations for purchase payments](../src/app/api/ledger/payment/route.ts#L403), and the [mark-paid path excludes purchase lines](../src/app/api/invoices/[id]/route.ts#L1060) from its receipt calculation.

**Result:** The customer can clear purchase debt on the ledger while the invoice remains unpaid, or an invoice can claim the purchase amount paid without a matching invoice application.

**Required correction:** Decide whether vehicle purchases are part of customer AR or a separately documented pass-through account. If included in the invoice, settle its purchase lines from the corresponding purchase receipts without charging the purchase again.

### G06 - High: receipt allocation, charge settlement, and partial invoices disagree [S]

[Receipt candidate selection](../src/app/api/ledger/payment/route.ts#L406) excludes `PARTIALLY_PAID`, while partial updates [do not set that status](../src/app/api/ledger/payment/route.ts#L457). Invoice selection includes the selected shipments' containers, so an older invoice for a different shipment in the same customer's container can consume a receipt intended for the selected shipment.

Invoice allocation starts from the full receipt independently of how much was applied to shipment debt. System-only/manual billing charges have no shipment ledger DEBIT, so [the outstanding-debt guard](../src/app/api/ledger/payment/route.ts#L170) can reject their payment. Conversely, settling ledger expenses [marks all non-void, non-purchase charges paid](../src/app/api/ledger/payment/route.ts#L327), potentially including disputed or otherwise unpaid charges.

**Required correction:** Allocate once against explicit invoice/charge/shipment targets; retain unapplied credit; include partial invoices; derive statuses from those applications rather than broad shipment updates.

### G07 - High: invoice settlement identifies debt by shipment, not exact invoice [S]

[Mark-paid expense selection](../src/app/api/invoices/[id]/route.ts#L1077) collects every pending expense for the shipment IDs, not just debts for the selected invoice. Paying one supplemental or partial-scope document can tag unrelated expenses invoiced/settled. Purchase/expense reconciliation relies partly on metadata rather than the available charge foreign key.

**Required correction:** Preserve exact ledger-entry/charge/invoice-line identity and settle only those amounts. Acceptance: two invoices on the same shipment cannot settle or retag one another's charges.

### G08 - High: legacy line appends bypass lifecycle and leave remaining amount stale [S]

[Active-invoice lookup](../src/lib/shipment-invoice.ts#L87) excludes only `CANCELLED`, and [the append helper](../src/lib/shipment-invoice.ts#L125) blocks only `PAID/CANCELLED`. It can therefore append to sent, overdue, void, or refunded documents. It updates subtotal and total [without updating `amountRemaining`](../src/lib/shipment-invoice.ts#L161), linking the charge, or selecting a deterministic mutable invoice.

Operational expense updates replace ledger entries but append more raw invoice lines. A later generation may rebuild a mutable document, but that eventual refresh is not a guarantee of immediate correctness.

**Required correction:** Use charge-linked document materialization; allow direct changes only before issue; update all totals together; create identified supplements or credits after issue.

### G09 - High: charge review and repricing are not equivalent to financial adjustments [S]

[System upsert](../src/lib/billing/shipment-charges.ts#L434) and [ledger sync](../src/lib/billing/shipment-charges.ts#L320) preserve `INVOICED/PAID` status but can replace the charge's amount. The issued invoice line remains a separate snapshot. An increase then stays on an already-invoiced charge instead of becoming a new approved delta.

[Voiding/disputing a charge](../src/app/api/shipments/[id]/charges/[chargeId]/route.ts#L103) updates billing state and mutable invoice lines, but does not reverse the source customer debit or supplier credit. [Manual charge creation](../src/app/api/shipments/[id]/charges/route.ts#L463) also does not reopen an already completed shipment's payment status.

**Required correction:** Distinguish billing holds from debt cancellation. Preserve issued/settled amounts; create explicit delta charges and ledger adjustments; update financial readiness from reconciled open amounts.

### G10 - High: shipment price/ownership edits leave historical financial facts inconsistent [S]

[Shipment PATCH](../src/app/api/shipments/[id]/route.ts#L720) accepts owner, service type, and [purchase price](../src/app/api/shipments/[id]/route.ts#L810), but its transaction [only updates the shipment](../src/app/api/shipments/[id]/route.ts#L842). It does not call purchase-debt synchronization or migrate/reverse invoices and ledger entries.

The purchase synchronization helper is called [after shipment creation commits](../src/app/api/shipments/route.ts#L578). Failure can therefore leave a created shipment/invoice with missing debt and an error response. Direct shipment/container updates also have different pricing side effects from the dedicated assignment workflows.

**Required correction:** Treat debtor reassignment and financial price changes as explicit atomic financial actions, with adjustment/reissue rules once documents have been issued.

### G11 - High: editing a selling line can overwrite independently agreed supplier cost [S]

The expense API supports different customer/company amounts, but invoice [line schema `companyAmount`](../src/app/api/invoices/[id]/route.ts#L764) is not used in posting. [Line synchronization](../src/app/api/invoices/[id]/route.ts#L145) writes the customer line amount into the company entry or creates a company credit for that same selling amount. Line updates can first delete matched entries, then recreate both sides at the customer price.

**Example:** Customer charge $150, supplier cost $100. Editing the invoice line can turn supplier cost into $150, erasing $50 margin. Supplier selection can also fall back to the container company for dispatch/transit-related lines.

**Required correction:** Keep supplier cost, customer sell amount, and supplier ownership independent; update only the intended economic record through explicit IDs.

### G12 - High: carrier settlement has no conserved monetary allocation [R/S]

[Selected credits](../src/app/api/finance/companies/[id]/settlements/route.ts#L137) are fully marked settled regardless of their sum versus `amountUSD`. Explicit selections do not exclude already settled credits; reference is not a unique settlement identity; payout amount/rate consistency is not checked.

**Reproduction:** A $10 payout marks a $100 payable settled. The remaining $90 disappears from the unsettled-entry list despite remaining in the company balance. A full settlement DEBIT is also ignored by [shipment company-payment status](../src/lib/company-payment-status.ts#L25) because it lacks `isCompanyPayment` and per-shipment allocation.

**Required correction:** Payout plus amount-level allocations to supplier charges, with partial balances, unique identity, FX validation, and a shared paid-to-company calculation.

### G13 - High: FX direction, currency mixing, and presentation disagree [R/S]

[Snapshot capture](../src/lib/financial/fx-snapshot.ts#L33) stores `roundToCents(1 / rate)`, while [conversion](../src/lib/financial/fx-snapshot.ts#L54) divides by the captured value as if it were the original rate. AED 367.25 at 3.6725 AED/USD becomes USD 1,360.19 instead of USD 100. FX rates are also rounded to currency cents, which is inappropriate rate precision.

[Generation](../src/app/api/invoices/generate/route.ts#L345) sums charges without partitioning by currency or converting amounts, then adopts the first charge's currency. System container allocations default USD even when source expenses have a currency. The auto-invoice path does not capture an FX snapshot. The conversion helper has no reporting callers in searched application/MCP/mobile/script source.

**Required correction:** One rate convention, high-precision rates, original/base amounts, compatible-currency invoice groups, explicit missing-rate handling, and consistent currency-aware PDFs and reports.

### G14 - High: financial reports have incompatible revenue, cost, and aging definitions [R/S]

See [the reporting matrix](#6-banking-documents-and-reporting-map). Two reproduced examples:

- $100 invoiced shipping fare plus the same shipment's $100 price yields $200 container revenue.
- $100 customer fare and $60 supplier charge yield $160 company profit; expected gross margin on those facts is $40. Paying the supplier then changes the reported profit even though accrued margin did not change.

Other reports include inactive invoice lines, count purchase revenue without consistent purchase cost, use customer selling charges as expenses, or omit partial/sent invoices from receivables. The UI/mobile continue calling older report paths, so merely adding a newer report endpoint does not unify visible results.

**Required correction:** Define shared reporting facts and period/currency/status policies. Verify revenue, gross margin, operating profit, received cash, and outstanding AR separately against one fixture set.

### G15 - High: mutation, summary, and export balance rules differ [R/S]

[Entry deletion](../src/app/api/ledger/[id]/route.ts#L306) recalculates balances locally without excluding allocation-only credits or removed bank imports. Reproduction: customer debt $100 with one $25 receipt and its $25 shipment allocation should leave $75 due; the delete path leaves $50. [Raw account summaries](../src/app/api/ledger/summary/route.ts#L21), [financial summary aggregation](../src/app/api/reports/financial/route.ts#L45), and [Excel export](../src/app/api/ledger/export-excel/route.ts#L95) also use different exclusions.

[Invoice deletion](../src/app/api/invoices/[id]/route.ts#L1406) deletes linked ledger entries without recalculating surviving account balances. [Manual customer posting](../src/app/api/ledger/route.ts#L356) calculates a starting balance before its transaction rather than running the shared recalculation. Several latest-entry queries omit the helper's `createdAt` tie-breaker.

**Required correction:** Use one deterministic balance projector and one posting-selection policy for writes, listings, summaries, exports, and reports. Receipt deletion must reverse associated applications, not only remove one row.

### G16 - High: importing a bank row is treated as posting rather than business matching [S/B]

[Customer CSV](../src/app/api/ledger/import-bank-csv/route.ts#L257), [Plaid](../src/lib/financial/plaidSync.ts#L192), and [Finicity](../src/lib/financial/finicitySync.ts#L235) create customer ledger entries directly. These are associated with the bank connection/importing user's account, not an identified invoice/customer receipt. They do not create payment allocations or resolve supplier payouts.

CSV/Plaid create `BankReconciliation` records marked `MATCHED` to their newly created entries. That confirms an import link, not a match to an already-recorded receipt. Finicity and company CSV do not populate this model. Source-key uniqueness is scoped by bank source, so a CSV and provider representation of the same transaction are not automatically deduplicated.

**Required correction:** Decide whether a bank feed represents a customer account or JACXI cash. Stage bank facts, then match or create the business posting once. Connect receipt/payout identities and preserve per-source provenance. Prevent manual receipt plus import from double counting the same cash event.

### G17 - Medium: replay and concurrent posting guarantees are incomplete [S]

[Payment replay lookup](../src/app/api/ledger/payment/route.ts#L200) occurs after outstanding-debt validation. A repeat of a fully settling payment can fail with no outstanding balance before reaching the replay lookup. Concurrent invoice/charge selection and balance reads have no demonstrated locking/version checks.

There **is** a partial unique index for non-null payment idempotency keys in the [payment migration](../prisma/migrations/20260911000000_phase1_payment_invoice_fk_and_reconciliation/migration.sql#L11). It should not be described as wholly unprotected. However, it is global while the lookup also filters by user, and the handler does not translate a concurrent unique collision into the original result. The [schema field](../prisma/schema.prisma#L461) does not declare that uniqueness.

**Required correction:** Replay before mutable business validation, bind the key to an agreed request scope/payload, preserve the migration constraint, and handle concurrent conflicts consistently. PostgreSQL concurrency behavior remains an integration test requirement.

### G18 - High: schema and migration history do not describe the same deployable finance system [S]

The [invoice status schema](../prisma/schema.prisma#L1518) includes `PARTIALLY_PAID/VOID/REFUNDED`, but checked-in [enum creation](../prisma/migrations/20260301000000_add_missing_schema_columns/migration.sql#L162) defines only `DRAFT/PENDING/SENT/PAID/OVERDUE/CANCELLED`; no later checked-in migration adds those three invoice status values. `InvoiceStatus` has a similar mismatch for newer values.

The schema also includes operating-expense, recurring-expense, budget, and transfer models without corresponding table-creation migrations in the checked-in migration tree. A separate [office-expense creation script](../scripts/create-office-expense-table.ts) exists, which does not establish that normal migration deployment builds the complete schema.

The [payment migration backfill](../prisma/migrations/20260911000000_phase1_payment_invoice_fk_and_reconciliation/migration.sql#L20) defaults existing `amountPaid` to zero and sets remaining to total without recognizing old `PAID` statuses or reconstructing historical receipt applications.

**Required correction:** Produce additive migrations and a status-aware, evidence-based backfill; verify migration-only fresh setup and an upgrade fixture. Actual database drift and applied out-of-band changes were not inspected.

### G19 - Medium: automatic invoicing and collection settings are only partly connected [S]

[Batch generation](../src/lib/services/auto-invoice.ts#L300) skips containers with no completed cash shipments, even though the single-container method supports credit shipments. Materialization can reopen completed shipments, and the method bases its paid decision on the earlier shipment snapshot. It does not reconcile prior intake invoices or create receipt/payment allocations for invoices declared paid by cash status.

[Automation settings](../src/lib/settings/automation-settings-defaults.ts#L1) expose payment terms and email flags, but the auto-invoice service hardcodes 30 days and does not send invoice email. The [deployment schedule](../vercel.json) does not schedule the separate [overdue cron](../src/app/api/cron/mark-overdue-invoices/route.ts) or recurring-expense processor. The scheduled [reminder cron](../src/app/api/cron/send-payment-reminders/route.ts#L28) does also mark invoices overdue, so overdue processing is not entirely absent, but both it and the overdue route omit partial invoices. Collection switches are not applied in these handlers.

**Required correction:** One generation policy for events and batches; honor stored terms/settings; schedule intended jobs explicitly; reconcile paid status from applications rather than cash-mode labels.

### G20 - Medium: issued document, screen, and PDF are not one immutable view [S]

[Invoice detail GET](../src/app/api/invoices/[id]/route.ts#L686) filters some lines using description/amount matches to current shipment ledger entries and recalculates the returned subtotal/total for invoices other than `PAID/CANCELLED`. It leaves returned stored `amountRemaining` untouched. The [list](../src/app/api/invoices/route.ts#L84) and [official PDF](../src/app/api/invoices/[id]/pdf/route.tsx#L40) use persisted records.

Thus a missing or reformatted ledger match can hide a line on the detail screen while it remains billed in the PDF/list and stored balance. [Legacy invoice creation UI](../src/app/dashboard/invoices/new/page.tsx#L106) also POSTs to `/api/invoices`, whose current [route](../src/app/api/invoices/route.ts#L10) exports GET only. The billing tab's [send action](../src/components/shipments/ShipmentBillingTab.tsx#L540) marks a document sent without performing the generation API's email flow.

**Required correction:** Render issued documents from their immutable stored snapshot, expose reconciliation warnings separately, and align creation/send UI actions with supported commands.

### G21 - Business decision: insurance value and supplier damage signs need confirmation [S/B]

[Materialization](../src/lib/billing/container-shipment-charge-materialization.ts#L151) bills the full `Shipment.insuranceValue` as an insurance charge. The same field is used as vehicle/insured value for [proportional expense allocation](../src/lib/expense-allocation.ts#L39). If it represents a $10,000 insured value rather than a premium, billing $10,000 as insurance is wrong; source establishes the behavior, but the intended business meaning must be confirmed.

`COMPANY_PAYS` damage [creates a company CREDIT](../src/app/api/containers/[id]/damages/route.ts#L195), which increases payable under the actual company convention. If the company owes JACXI compensation, this direction is inconsistent; if this records an additional supplier charge, the label is misleading. Container P&L subtracts company-paid damages while showing JACXI-paid compensation separately, another policy mismatch to resolve with actual business scenarios.

**Required decision:** Separate insured value, insurance premium, supplier damage recovery, and customer compensation. State who owes whom for each damage type before changing signs or historical balances.

### G22 - Medium: allocation, tax, and milestone policy is not consistently enforced [R/S/B]

[Generation allocation](../src/lib/expense-allocation.ts#L26) retains fractional cents, whereas operational allocation distributes cent remainders. Splitting $100 across three customers and summing rounded invoice amounts produces $99.99. `CUSTOM` allocation silently behaves as equal split.

[Tax calculation utilities](../src/lib/financial/tax.ts#L90) have tests but no production calculation callers in searched source; generation uses zero tax and the invoice API accepts a manual tax amount. Region/exemption/rate evidence is not preserved on the invoice. [Generation charge selection](../src/app/api/invoices/generate/route.ts#L316) checks approval and invoice linkage, not whether `billableAt` or the named milestone is due.

**Required correction:** A shared cent-conserving allocator, explicit tax policy/snapshot, and a defined relationship between milestone, approval, billable date, and operational readiness. No tax rate or release policy should be assumed solely from field names.

### G23 - Medium: financial audit history is not an append-only posting history [S]

Invoice audit logs and charge audit logs exist, which is useful. However, [customer/company entry deletion](../src/app/api/ledger/[id]/route.ts#L194), [company entry editing](../src/app/api/finance/companies/ledger/[entryId]/route.ts#L151), and [transfer cancellation](../src/lib/ledger-transfer.ts#L343) mutate or delete financial facts. Expense replacement changes ledger IDs that source-backed charges refer to. Customer metadata edits can also change flags that affect balance inclusion without recalculation in that mutation.

The [MCP expense transaction](../mcps/jacxishipping/src/data-provider.ts#L3563) duplicates web posting logic, stores zero initial balances without recalculating them, attributes creation to the customer, and defaults company recovery differently from the web expense API. An audit entry outside the financial transaction does not make these paths equivalent.

**Required correction:** Share posting operations across web/mobile/MCP; preserve actor and economic source; reverse posted facts instead of deleting them; make audit/event persistence part of the financial transaction where required.

### G24 - Integration boundary: vendor bills, operating expenses, portals, and the general ledger [S/B]

Vendor/container invoices are standalone documents. Office expenses, recurring expenses, and budgets are standalone operating-cost modules. Portal accounts are deliberately separate. There is no chart-of-accounts/journal/cash-control model connecting all these into a balanced business general ledger in the [current schema](../prisma/schema.prisma).

This is acceptable for an operational subledger product if labeled clearly. It is a gap if the expectation is a complete company financial statement, bank reconciliation, or consolidated profitability system. Cash forecasts also omit supplier and office payouts.

**Required decision:** Define whether the product remains operational AR/AP with an export to accounting software, or owns a complete general ledger. Regardless of that choice, vendor bills must not be confused with customer invoices, and portal payments must clearly identify whether they settle JACXI debt.

## 9. Recommended connected flow

This is the proposed target, not the current implementation. It can be introduced incrementally around existing models and helpers rather than by replacing every screen.

```mermaid
flowchart TD
    Event[Shipment service / operational expense / adjustment] --> Identity[Stable economic source and shipment allocation]
    Identity --> Sell[Customer charge: selling amount]
    Identity --> Cost[Supplier payable: independent cost]
    Sell --> Review[Approval and billable-date policy]
    Review --> Issue[Issue immutable invoice snapshot]
    Issue --> AR[Exactly one customer receivable posting]

    Cash[Confirmed receipt or available customer credit] --> Receipt[Unique receipt / credit application]
    Receipt --> Apply[Allocate to invoice lines and shipment charges]
    Apply --> AR
    Apply --> States[Derive invoice / charge / shipment financial states]

    Payout[Confirmed supplier payout] --> Settlement[Unique payout and monetary allocations]
    Settlement --> Cost
    Settlement --> CompanyStatus[Derive supplier paid / partial / unpaid]

    Bank[Imported bank facts] --> Stage[Unmatched bank transactions]
    Stage --> Match[Match existing receipt or payout, or create once]
    Match --> Receipt
    Match --> Settlement

    Change[Credit note / refund / reversal] --> Adjust[Explicit adjustment and reversal applications]
    Adjust --> AR
    Adjust --> Cost
    Adjust --> States

    AR --> Facts[Shared reconciled reporting facts]
    Cost --> Facts
    Opex[Operating costs and vendor bills] --> Facts
    Facts --> Reports[AR / AP / gross margin / operating profit / cash forecast]
```

Core implementation choices:

- Choose the receivable recognition point explicitly: approval, service milestone, or invoice issue. If debt is posted before issue, invoicing must link that debt rather than post it again.
- Use one financial transaction per command: issue, receive, apply credit, refund, reverse, settle, or reassign debtor. Notifications can follow the commit; financial audit persistence should be reliable and tied to the command.
- Add exact links where metadata is carrying business identity. Keep JSON for provenance/details, not as the only payment or allocation constraint.
- Preserve the distinction between selling revenue, supplier cost, customer receipt, supplier payout, price credit, and cash refund.
- Convert at a documented rate and retain original/base amounts. Never combine currencies just because they share a numeric field.
- Derive statuses and all report totals from these common facts. A status-only mutation must not fabricate a payment.

## 10. Phased implementation plan

All phases below are planned, not implemented. Gap IDs identify the primary work package; a gap spanning several modules is closed only after its downstream integration checks pass. Existing findings remain open until verified fixes exist. Database inspection and historical repair have not been performed.

| Phase | Outcome | Primary gaps | Prerequisites | Completion gate |
| --- | --- | --- | --- | --- |
| 1 | Confirm accounting policies and field meanings, reconcile schema history, and establish a baseline | G18, G21, G24 | None | No unresolved core accounting ambiguity; field meanings documented; fresh/upgrade migrations verified; discrepancies measurable and categorized |
| 2 | Establish a consistent accounting engine for posting, FX, balances, identity, reversals, and audit | G13, G15, G17, G23 | Phase 1 | No duplicate economic postings/retry effects; balances reconcile; originals survive reversals; valid posting transitions and real PostgreSQL concurrency checks |
| 3 | Establish source-linked billing and invoice integrity with independent supplier costs | G01, G05, G07, G08, G09, G10, G11, G22 | Phase 2 | Bill each economic revision once; exact debt links; immutable issued amounts; conserved allocations; supplier independence; verified concurrent lifecycle outcomes |
| 4 | Reconcile customer receipts, exact applications, refunds, and financial states | G02, G03, G04, G06 | Phase 3 | Receipt/credit value conserved; exact partial/purchase settlement; bounded cumulative refunds; shared transitions; real concurrency/rollback evidence |
| 5 | Reconcile supplier obligations, confirmed payouts, advances, and settlement applications | G12 | Phase 3 | Exact payout allocations/residuals; visible partial payables/advances; shared company/shipment status; preserved correction history and real concurrency evidence |
| 6 | Connect normalized bank evidence to business reconciliation and authoritative financial reports | G14, G16 | Phases 4 and 5 | No duplicate cash from imports/matches; amount-conserving reconciliation; consistent revenue/cost/AR/AP/cash facts; explicit date/currency/completeness limits |
| 7 | Connect durable automation, truthful delivery, and authoritative financial channel/document contracts | G19, G20 | Phase 6 | Effective persisted settings/jobs; no duplicate automatic finance; issued/live document parity; supported web/mobile/MCP actions and honest delivery/recovery evidence |
| 8 | Reconcile historical data and release verified changes | All gaps: final verification and reconciliation | Phase 7 | Reviewed repairs are repeatable; financial exceptions resolved or explicitly recorded; deployment and post-release checks pass |

Phases 4 and 5 can proceed independently after Phase 3. Historical discrepancy discovery starts in Phase 1, but applying repairs belongs to Phase 8. Critical duplicate-billing, false-paid, and refund scenarios must pass before releasing the connected financial flow.

```mermaid
flowchart LR
    P1[Phase 1: Rules and schema] --> P2[Phase 2: Posting foundation]
    P2 --> P3[Phase 3: Charges and invoices]
    P3 --> P4[Phase 4: Customer settlement]
    P3 --> P5[Phase 5: Company settlement]
    P4 --> P6[Phase 6: Banking and reports]
    P5 --> P6
    P6 --> P7[Phase 7: Automation and channels]
    P7 --> P8[Phase 8: Historical repair and release]
```

### Phase 1 - Rules, schema, and accounting policies

Use the [standalone Phase 1 execution prompt](./PHASE_1_FINANCE_EXECUTION_PROMPT.md) for the implementation scope, decision register, migration checks, baseline inventory, deliverables, and completion criteria. Preparing this prompt does not mean Phase 1 has been executed.

**Objective:** Establish authoritative financial rules and database foundations before changing transaction-processing behavior.

- Define revenue, cost, receivable/payable recognition, payments, refunds, reversals, and settlements; distinguish purchases, insurance value/premium, damage obligations, and cash-mode labels from financial evidence.
- Define currency precision, rounding, exchange-rate sources, and conversion dates. Document all relevant financial field meanings, authoritative writers, ownership, and transaction responsibilities.
- Define whether bank feeds represent JACXI cash or customer accounts; whether portal collections settle JACXI debt; and whether the product remains operational AR/AP or integrates with a general ledger. Full general-ledger implementation is not assumed by this plan.
- Review relationships, constraints, indexes, and schema/migration coverage; implement compatible structural corrections and verify fresh/upgrade paths in isolated databases. Preserve existing payment-key protection and classify duplicates before enforcing new constraints.
- Establish an executable read-only baseline of orphaned, duplicate, incomplete, and inconsistent records, including overlapping charges, missing applications, settlement flags, stale balances, FX anomalies, and historical backfill effects. Distinguish measured real-data findings from fixture results and unmeasured exposure.

**Deliverables:** Accounting policy specification; database schema assessment; migration remediation plan with implementation/validation evidence; financial discrepancy baseline; data-integrity requirements. These can be sections of one report linked to executable migrations, inventory queries, and tests.

**Done when:** All relevant financial fields have documented meanings; core accounting rules are confirmed without unresolved ambiguity; migration-only fresh setup and an upgrade fixture pass in isolated PostgreSQL; discrepancies are measurable and categorized. An unresolved core decision blocks full Phase 1 sign-off, even if independent work can continue. Documenting a policy does not itself fix later-phase transaction behavior.

**Execution update (2026-11-29):** [Phase 1 finance report](./PHASE_1_FINANCE_REPORT.md) records source rechecks, additive migrations, an executable synthetic/read-only baseline, and validation. Status remains **partially complete**: core accounting approval, isolated PostgreSQL migration/replay tests, broader baseline coverage, and real-data counts are outstanding. A later migration-test attempt did not stay isolated: Prisma reported applying six new migrations to a remote endpoint because the configured `directUrl` was not overridden. The migration SQL ran schema checks and aggregate orphan-count guards, but their results were not captured; no baseline or post-deploy query was performed. The target is unverified. See the report's incident record and require the database owner to review before any follow-up. The earlier statement that production exposure was not implied is superseded; exposure remains unmeasured.

### Phase 2 - Accounting foundation

Use the [standalone Phase 2 execution prompt](./PHASE_2_FINANCE_EXECUTION_PROMPT.md) for the posting, currency, balance, replay, audit, and reversal requirements, PostgreSQL verification matrix, and completion gates. Preparing this prompt does not mean Phase 1 or Phase 2 has been executed.

**Objective:** Establish a consistent accounting engine with explicit financial rules and connected module integrations.

- Standardize posting across applicable module writers with explicit debit/credit directions, account boundaries, posting-state transitions, and validation. Enforce balanced journals where actual double-entry accounting applies; do not artificially balance independent customer and supplier subledgers.
- Standardize original/base currency amounts, FX sources/conversion dates, direction, precision, rounding, and missing-rate handling. Correct FX capture/conversion before downstream posting uses it.
- Reuse authoritative deterministic balances across posting, reversal, summaries, exports, and affected financial reads, including allocation-only and removed-import exclusions.
- Provide atomic commands, stable economic identities, payload-aware idempotency, and deliberate concurrent-conflict handling. A different replay key must not duplicate the same identified financial event.
- Preserve original postings through linked reversals and complete, transactionally retained financial audit history. Keep actor/source/reason/time evidence and prevent concurrent posting/reversal from corrupting balances or linked states.

**Deliverables:** Standardized posting service; FX calculation service; balance calculation framework; idempotency controls; reversal mechanism; audit-history framework. Reuse existing implementations where appropriate, connect current writers, and document remaining later-phase integration dependencies.

**Done when:** The same identified transaction cannot post twice; retries create no additional financial effects; reversals preserve originals; balances reconcile to underlying postings; concurrent transactions preserve financial integrity. Verify correct FX and signs with concrete fixtures: AED 367.25 equals USD 100 at 3.6725 AED/USD, and $100 debt less one $25 receipt leaves $75 despite its allocation marker. PostgreSQL tests must prove transaction, constraint, lifecycle, and concurrency outcomes; mocks alone do not pass these gates.

### Phase 3 - Billing and invoice integrity

Use the [standalone Phase 3 execution prompt](./PHASE_3_FINANCE_EXECUTION_PROMPT.md) for source identity, draft/issued lifecycle, purchase/debt links, supplier-cost separation, allocation and eligibility rules, and end-to-end acceptance checks. Preparing this prompt does not mean the implementation phases have been executed.

**Objective:** Bill each legitimate economic amount once, preserve issued document integrity, and keep customer obligations and supplier costs independently traceable.

- Remove overlapping container/ledger/price-list representations and identify each economic source, revision, and shipment share across intake, shipment, container, manual, and automated callers. A new replay key or generation scope must not duplicate the same amount.
- Replace description matching and raw appends with exact source/charge/invoice-line/customer-debt links. Reuse an already posted obligation or create it once at the confirmed recognition point; invoice generation must not fabricate received cash.
- Make draft refresh and arithmetic deterministic, preserving actual applications. Protect issued snapshots and settled amounts, and create only the correct net supplement/credit for later changes. Define concurrent issue/refresh guards and explicit multi-customer failure/retry outcomes.
- Keep selling amount, supplier cost, and supplier company independent. Define atomic purchase, service, ownership, price, and assignment corrections without silently moving old customer debt or supplier liability.
- Conserve allocation minor units and enforce approved review, milestone/date, currency, insurance, damage, and tax rules with retained calculation evidence. A billing hold is distinct from debt cancellation or a refund.

**Deliverables:** Canonical charge generation service; invoice lifecycle and adjustment service; source-to-ledger traceability model; allocation and billing-eligibility controls; supplier-cost separation controls; billing regression and reconciliation evidence. Reuse connected existing implementations and record precise Phase 4/5 consumer interfaces and remaining gaps.

**Done when:** One $100 expense is billed once across repeated/concurrent scopes; three allocations still total $100; issued $100 changed to $120 then $130 creates only $20 and $10 adjustments; customer-price edits preserve independent supplier cost; exact debt links and required recognition reconcile without invented payment. PostgreSQL checks must verify lifecycle races, source uniqueness, atomic failures, and truthful multi-customer outcomes. Phase 3 linkage completion alone does not close Phase 4 purchase/settlement behavior.

### Phase 4 - Customer receipts, allocations, refunds, and settlement

Use the [standalone Phase 4 execution prompt](./PHASE_4_FINANCE_EXECUTION_PROMPT.md) for receipt/credit conservation, exact applications, cumulative refunds, shared financial transitions, caller integration, and PostgreSQL acceptance checks. Preparing this prompt does not mean Phase 4 or its prerequisites have been implemented.

**Objective:** Make customer receipts, credit use, invoice/charge/shipment settlement, refunds, and account balances reconcile to the same identified financial facts.

- Record each confirmed receipt once and apply it or identified existing credit without another cash effect. Preserve accurate methods/currencies and explicit unapplied overpayment; never manufacture a receipt from a paid status or CASH label.
- Allocate against exact invoice-line/charge/debt targets, including partial invoices, purchase debt, canonical manual charges, and multi-shipment documents. Invoice and shipment attribution share one funds budget; neither shared containers nor broad expense flags authorize settling unrelated obligations.
- Persist applications, required ledger effects, balances, financial state, and audit atomically. Use the same commands for single, bulk, direct-status, linked deletion/reversal, and affected automatic callers with truthful partial-result/retry behavior.
- Separate cash refunds, price credits, unapplications, cancellations, and reversals. Limit cumulative refunds to eligible net confirmed cash, preserve original history and exact application lineage, and do not treat non-cash credit as refundable money.
- Derive financial states from reconciled residuals, preserving review/dispute, independent supplier obligations, and operational shipping state. Protect simultaneous receipt/application/refund/reversal operations against duplicate effects and overspending.

**Deliverables:** Customer receipt and credit-application service; invoice and charge allocation model; refund and settlement-reversal mechanism; financial state derivation/shared transition controls; connected caller/compatibility adapters; customer settlement regression and reconciliation evidence.

**Done when:** A $100 expense invoice has $100 of valid settlement evidence and no remaining debt; $40 then $60 payments settle a $100 obligation exactly; an existing deposit is applied without new cash; a $120 receipt leaves $20 unapplied after settling $100. A customer with only $100 eligible receipts cannot receive a $500 refund, and cumulative refunds cannot exceed entitlement. PostgreSQL tests verify exact purchase/invoice settlement, source conservation, shared transitions, atomic failures, and concurrent requests. G05/G07 close only when their Phase 3 identities and these settlement consumers both pass.

### Phase 5 - Company payables and settlement allocation

Use the [standalone Phase 5 execution prompt](./PHASE_5_FINANCE_EXECUTION_PROMPT.md) for payable identity, payout/advance conservation, partial settlement, supplier corrections, exact shipment attribution, statements, and PostgreSQL acceptance checks. Preparing this prompt does not mean Phase 5 or its prerequisites have been implemented. Phase 4 is not an additional prerequisite; both settlement phases depend on verified Phase 3 foundations.

**Objective:** Make supplier obligations, confirmed payout/credit applications, open residuals, and company/shipment financial state agree without changing independent customer prices or accrued supplier cost.

- Preserve the exact independently recognized supplier obligation, original counterparty, currency, operational/vendor source, and frozen shipment share. A current container assignment or matching description is not authority to move old liability.
- Allocate each confirmed payout or identified advance/credit to exact payable amounts. Keep partial obligations visible, conserve one funds budget across shipments, expose unapplied advances separately, and prevent settled-item reselection or replay from paying twice.
- Validate base/original payout amounts, captured FX direction/precision/source, methods, fees, dates, and confirmation evidence. Pending instructions, non-cash transfers, and arbitrary DEBIT flags are not automatically confirmed supplier cash payments.
- Persist payout/application/ledger/balance/status/audit facts atomically, and derive company, shipment, settlement-history, and statement results from the same allocations. Keep gross open payables distinct from net account position.
- Preserve original records through identified unapplications, payout reversals, supplier credit notes, cost adjustments, and cash returns. Protect concurrent payments/advance use/reversals and retain source facts for Phase 6 bank matching without initiating live transfers.

**Deliverables:** Supplier payable/source-link model; confirmed payout service; settlement allocation/advance controls; supplier correction/reversal mechanism; company/shipment status and statement integration; supplier settlement regression and reconciliation evidence.

**Done when:** A $10 payout against a $100 payable leaves $90 open, and a later $90 closes it once; advance application creates no new payout; confirmed FX amounts and fees reconcile; company ledger, unpaid lists, shipment status, and committed statements agree. Source cost and accrued margin remain unchanged by principal payment. Real PostgreSQL checks verify exact allocations, replay, concurrent capacity/state changes, atomic failure, retained history, and compatible upgrades.

### Phase 6 - Bank reconciliation and financial reports

Use the [standalone Phase 6 execution prompt](./PHASE_6_FINANCE_EXECUTION_PROMPT.md) for normalized bank observations, exact business matching/create-once commands, statement exceptions, common metric definitions, current report consumers, and PostgreSQL acceptance checks. Preparing this prompt does not mean Phase 6 or the required customer/supplier settlement foundations have been implemented.

**Objective:** Reconcile bank evidence to identified business cash events without duplication and make financial reports derive consistently from approved recognition, obligation, application, and adjustment facts.

- Stage CSV/Plaid/Finicity/company bank observations with explicit account ownership, source-scoped identity, normalized direction/currency/date, and preserved pending/modified/removed provenance. An import actor is not automatically a customer debtor, and similar rows are not automatically duplicate cash.
- Match existing receipts/payouts without another posting; use an authorized shared command to create a missing event once. Conserve amount-level capacities for supported grouping/fees/FX, preserve correction/unmatch history, and distinguish import linkage, suggestions, confirmed matches, and unresolved evidence.
- Check bank statement arithmetic within its true account/currency/period while exposing unmatched/outstanding items and the actual book-to-bank scope. Counterparty receivable/payable balances cannot substitute for bank cash controls.
- Use common recognized revenue/cost/operating-profit, gross AR/AP, credit/advance, actual cash, and forecast facts. Remove duplicated invoice/shipment revenue and supplier-cost profit signs; principal settlement does not change accrued margin.
- Apply consistent economic dates, as-of/knowledge cutoffs, currencies, invoice/obligation residuals, partial/current/unknown aging, group attribution, and summary/drill-down completeness. Connect current financial/analytics/web/mobile/MCP/export callers rather than only adding another correct endpoint.

**Deliverables:** Normalized bank-evidence ingestion; business reconciliation/create-once commands; statement reconciliation/exception controls; authoritative financial facts/metric definitions; connected reporting/caller adapters; banking/reporting regression and reconciliation evidence.

**Done when:** A recorded receipt/payout plus its bank observation affects money once; statement matches preserve unresolved exceptions; $100 revenue less $60 supplier cost reports $40 gross margin before and after principal payment; partial AR/AP and forecasts reconcile to their source applications and dates. Reports must agree across equivalent scopes and retain missing-rate/unknown/completeness states. Real PostgreSQL checks verify match capacities, concurrent create/correct/replay, cursor rollback, consistent report snapshots, and compatible upgrades without historical reposting.

### Phase 7 - Automation, UI, documents, and caller parity

Use the [standalone Phase 7 execution prompt](./PHASE_7_FINANCE_EXECUTION_PROMPT.md) for effective settings, event/batch/scheduled work, delivery intent/outcome, financial document contracts, web/mobile/MCP action parity, and connected acceptance checks. Preparing this prompt does not mean Phase 7 or its preceding financial foundations have been implemented.

**Objective:** Make automatic and manual channels invoke the same financial commands and show consistent issued/live facts, with settings, job recovery, and external delivery outcomes that reflect reality.

- Persist and validate authoritative automation policy across supported instances; honor master/event/batch/terms/email/collection controls and expose read/save failures rather than silently enabling defaults or reporting unpersisted success.
- Connect intake/completion/batch/manual triggers and intended overdue/reminder/recurring/bank jobs to the shared commands with stable economic/occurrence identities, explicit schedules/timezones/authorization, bounded progress/retry/catch-up, and truthful partial outcomes. CASH or shipment flags never create receipts.
- Separate issuance and financial settlement from send requested, provider accepted, delivered, failed, and unknown outcomes. Use residual-aware reminders, preserved delivery attempts, post-commit dispatch, and realistic retry/external-delivery guarantees without messaging real customers during validation.
- Render list/detail/preview/PDF/email/mobile/MCP from the same issued snapshot plus explicit current settlement/as-of facts. Preserve currency/signed amounts/document identity and expose reconciliation warnings without hiding billed lines or mutating records on read.
- Replace unsupported creation and status-only/compound monetary actions with connected typed/authorized commands, consistent methods/actors/replays/cache/error handling, supported mobile downloads, and Phase 5/6 report/banking scope. Preserve existing design/localization and portal/vendor boundaries.

**Deliverables:** Authoritative automation settings/policy integration; unified scheduled/event execution/recovery controls; invoice/collection delivery lifecycle; shared financial document/read contracts/rendering; web/mobile/MCP action/view adapters; cross-channel automation/document verification evidence.

**Done when:** Effective settings/terms and intended jobs work across supported runtimes; overlapping triggers/recovery do not duplicate finance; partial collections quote real residuals; delivery status reflects actual evidence and uncertainty; issued totals/live balances agree across supported channels. Real PostgreSQL, API/browser/PDF, and applicable mobile/MCP checks must verify connected outcomes and identify unavailable platform gates explicitly. No prompt, status label, schedule comment, or generated PDF object alone proves completion.

### Phase 8 - Historical reconciliation and release

- Re-run the Phase 1 inventory against the corrected invariants. Classify each historical discrepancy using transaction-level evidence rather than inferring missing cash from a `PAID` label.
- Prepare reviewed, repeatable repair batches with before/after evidence and dry-run output. Preserve issued documents; use explicit adjustments/reversals and reapplications where required.
- Validate repair behavior on a restored, isolated database and verify that rerunning a completed batch creates no additional postings. Retain unresolved records as visible exceptions rather than inventing balancing payments.
- Release in controlled batches with backups, a tested rollback strategy, and post-release reconciliation of AR/AP, customer/company balances, invoice applications, bank matches, and reporting totals.

**Done when:** Every gap's acceptance checks pass, historical exceptions are corrected or explicitly accounted for, and post-release totals reconcile. Do not mass-regenerate invoices or reset production balances from status alone. Applying production repairs and deploying changes are separate execution steps, not actions performed by this planning update.

## 11. Verification performed

The normal repository test command was attempted but could not start: `tsx` is unavailable and dependencies are not installed. No package installation or database/schema changes were made for this analysis.

A session-local Node harness used the built-in TypeScript stripper and VM modules to execute actual helpers and route bodies. Prisma/database methods, authentication, response objects, validation adapters, and notification/email calls were mocked. Requests supplied valid fixture payloads; these checks do not test Zod validation, real transaction rollback, SQL constraints, authorization, provider behavior, rendering, or concurrency.

| Check | Observed result | Interpretation |
| --- | --- | --- |
| V01 Customer balance baseline | $100 debt - $25 receipt = $75; allocation-only credit excluded | Canonical helper behaves correctly on this fixture |
| V02 Container materialization | $100 expense -> $200 charges | Confirms G01 |
| V03 Mark expense invoice paid | Invoice paid $100; debt $100; zero payments | Confirms G02 |
| V04 Inject failure after invoice update | 500 response with invoice status already `PAID` | Confirms transaction boundary in G02; not a PostgreSQL rollback test |
| V05 Excess refund | $500 refund accepted after only $100 receipt on $1,000 invoice; another CREDIT posted | Confirms G03 |
| V06 Repeat refund key | Two $20 credits; paid amount reduced twice | Confirms G03 |
| V07 Bulk mark paid | `PAID`, paid amount $0, remaining $100 | Confirms G04 |
| V08 Partial carrier payout | $10 payout fully marks $100 payable settled | Confirms G12 |
| V09 Company payment status | Full `isSettlement` payout still yields `UNPAID` | Confirms status-rule mismatch in G12 |
| V10 AED snapshot conversion | AED 367.25 -> USD 1,360.19 instead of USD 100 | Confirms G13 |
| V11 Container revenue | $100 invoice plus underlying $100 fare -> $200 revenue | Confirms G14 |
| V12 Company profit | $100 fare and $60 supplier cost -> $160 profit | Confirms G14 |
| V13 Delete recalculation | Expected $75 due; resulting stored balance $50 | Confirms G15 |
| V14 Allocation rounding | $100 / three customer allocations -> $99.99 billed after rounding | Confirms G22 |

All 14 source-level checks passed their assertions about the observed behavior. Thirteen checks demonstrate mismatches; the first is a positive baseline. Passing these checks does **not** mean the financial defects are fixed.

Existing coverage inspected includes [ledger helper and string matcher tests](../src/lib/financial-gaps-resolution.test.ts), [charge synchronization tests](../src/lib/billing/shipment-charges.test.ts), [invoice number/arithmetic tests](../src/lib/shipment-invoice.test.ts), [PDF scope tests](../src/lib/billing/invoice-generation-scope.test.ts), and [carrier settlement test](../src/app/api/finance/carrier-settlement.test.ts). The last checks exported handler types rather than executing the payable-allocation business flow.

Outstanding validation: PostgreSQL migration replay and constraints, concurrent receipt/generation/settlement retries, actual production reconciliation counts, PDF/UI parity with installed dependencies, and policy confirmation for vehicle purchase accounting, insurance, damage recovery, portal settlement, milestone billing, and the general-ledger boundary.
