# Jacxi Shipping Redesign Task Checklist

Follow [the plan](./plan.md) in dependency order, preserving existing route behavior and verifying each slice before advancing. In Tasks 6–21 and 26–27, dashboard route names are abbreviated to their suffix under `/dashboard` (for example, `/shipments` means `/dashboard/shipments`). The dashboard overview itself is `/dashboard`. Dashboard tracking is `/dashboard/tracking`; the separate public tracking page is `/tracking`. Partner pages are scoped beneath `/portal/[portalId]`.

## Phase 1: Shared foundation

### Shared-foundation status: December 5, 2026

- Completed the resumed Copilot dialog slice: shared focus management, Escape dismissal, focus return, inert closed content, accessible control names, and modal-layer stacking. Chat drafts and the slide animation remain mounted.
- Added `tests/e2e/admin-copilot-dialog.spec.ts`: all 6 tests pass, covering focus isolation/return, drafts, rapid close, clock-independent message keys, and request-error recovery. Responsive coverage includes 375, 390, 768, 1024, and 1440px.
- Reconciled the existing shipment lifecycle tests with the native dispatch/transit selectors, vehicle heading, current transit-company model, token PDF action, and financial-tab expense action. Both shipment tests now pass, including invalid-token handling and customer permissions. Fixed the release-token label and removed a duplicate root toast host; errors are asserted to appear once.
- Added optional `PLAYWRIGHT_CHANNEL` support without changing the default browser. Verification used the already-installed Chrome, the existing local server, one worker, and a session-local `--output` directory so checked-in diagnostics remain untouched.
- `npm test`: 356 passed, 0 failed. `npx tsc --noEmit` and `npx next build --webpack` passed.
- `npm run build` is blocked during Prisma generation by a Windows engine DLL lock held by the running application. The Next.js bundle was built using the existing generated Prisma client without stopping that application.
- `npm run lint` runs the installed Next.js Core Web Vitals and TypeScript recommended rules. Shared-foundation repairs reduced the full-workspace baseline from 1,022 errors / 696 warnings to 1,007 errors / 692 warnings across 793 files. No rules were disabled. The dashboard shell, shared design-system components, DataTable, and new regression tests have 0 errors and 8 remaining warnings across the 36-file scoped check. Full-workspace lint remains a checkpoint blocker.
- Repaired route-driven mobile menu closure, hydration-safe saved sidebar preferences, autocomplete selection resets, tooltip event composition, compatibility/table types, and Copilot initialization and error types. Three dependent dispatch cell renderers now read typed row fields; that route's pre-existing lint count is unchanged.
- Added `tests/e2e/shared-foundation.spec.ts` with browser-history navigation, sidebar persistence/hydration, tooltip keyboard behavior, table sorting/column visibility, and keyboard autocomplete coverage. Common authenticated dashboard fixtures are shared by the browser tests.
- The final E2E run has 13 passed, 0 failed, and 1 deployment PDF smoke test skipped because no deployment URL is configured.
- Reconciled `docs/DESIGN_SYSTEM.txt` and stale global CSS comments with the live fonts, theme/density hook, local compatibility components, tokens, radii, elevation, layout spacing, control behavior, and toast ownership. The runtime does not use the previously documented Material UI theme or deleted TypeScript token directory.
- Shared-foundation review remains open; this slice does not mark the page-family redesign complete.

### Shared-foundation status: December 7, 2026

- Workspace tray dismissal is tied to the newest item, so a new workspace item shows the tray again after a dismiss.
- The branding hydration check looks for the refreshed company name on the logo link. A missing logo image keeps the name in the accessible label, so the check no longer depends on the image error fallback.
- `npx tsc --noEmit` passed. Shared-foundation and Copilot browser tests: 15 passed, 0 failed, against the local server at `http://127.0.0.1:3001`.
- Analytics now leads with shipments, revenue, dispatch spend, and completed dispatches from the existing payload. Volume and dispatch status sit above the revenue and spend charts. Operations uses the shared header and quieter mode labels. Flow, dispatch, container, pipeline, and radar behavior is unchanged.
- Full-workspace `npm run lint` and `npm run build` were not re-run. The lint checkpoint stays open. Tasks 7–29 have not started.

### Task 1: Align runtime tokens and design-system documentation

**Description:** Read `AGENTS.md` and the relevant installed Next.js 16 guidance before implementation. Audit the live theme/provider and token usage, refine the runtime token layer toward the approved neutral/navy visual system, and reconcile `docs/DESIGN_SYSTEM.txt` with what the application actually uses.

**Acceptance criteria:**
- [ ] Runtime tokens, typography, focus treatment, and responsive defaults are consistent and remain the single source of truth.
- [x] Documentation accurately describes the live CSS/provider setup and removes references to nonexistent theme/token files.
- [x] No business logic, theme provider responsibilities, or app dependencies change.

**Verification:** `npm run lint`; `npx tsc --noEmit`; `npm run build`.

**Dependencies:** None.

**Files likely touched:**
- `src/app/globals.css`
- `docs/DESIGN_SYSTEM.txt`
- `src/components/providers/Providers.tsx` (only if needed to align existing theme tokens)

**Estimated scope:** Small.

### Task 2: Refine shared buttons and form controls

**Description:** Update the existing reusable action, button, field, select, and autocomplete components so form and action patterns are consistent across all route families.

**Acceptance criteria:**
- [ ] Existing props, keyboard behavior, validation, disabled/loading behavior, and form submission semantics are preserved.
- [ ] Focus, error, disabled, and compact visual states are clear and accessible.
- [ ] Existing consumers compile without introducing one-off replacements.

**Verification:** `npm run lint`; `npx tsc --noEmit`; run relevant existing component tests, if present.

**Dependencies:** Task 1.

**Files likely touched:**
- `src/components/design-system/ActionButton.tsx`
- `src/components/design-system/Button.tsx`
- `src/components/design-system/JacxiButton.tsx`
- `src/components/design-system/FormField.tsx`
- `src/components/design-system/Select.tsx`

**Estimated scope:** Medium.

### Task 3: Standardize tables, badges, and feedback states

**Description:** Align shared data tables, mobile cards, status badges, page headers, statistics, and alert/empty/loading/skeleton patterns for use throughout the platform.

**Acceptance criteria:**
- [ ] Table sorting, filtering, pagination, row actions, and responsive behavior already provided by consumers continue to work.
- [ ] Statuses remain based on existing domain values; loading, empty, and error states do not imply fabricated data.
- [ ] Page headers and feedback components follow the shared spacing, type, border, and color system.

**Verification:** `npm run lint`; `npx tsc --noEmit`; run focused existing tests and inspect representative list states.

**Dependencies:** Task 1.

**Files likely touched:**
- `src/components/design-system/Table.tsx`
- `src/components/design-system/MobileCard.tsx`
- `src/components/design-system/StatusBadge.tsx`
- `src/components/design-system/PageHeader.tsx`
- `src/components/design-system/EmptyState.tsx`

**Estimated scope:** Medium.

### Task 4: Standardize overlays and shared utilities

**Description:** Apply the design system to existing modal, drawer, toast, alert, tooltip, breadcrumb, keyboard-shortcut, and skeleton/loading utilities without changing their APIs or interactions.

**Acceptance criteria:**
- [ ] Dialogs and drawers remain keyboard-operable, dismiss correctly, and retain their existing content/actions.
- [ ] Toasts, alerts, tooltips, breadcrumbs, and shortcuts remain available to current consumers.
- [ ] The shared component barrel exports all existing public components with no regressions.

**Verification:** `npm run lint`; `npx tsc --noEmit`; manually check one modal, drawer, toast, and loading state.

**Dependencies:** Tasks 1–3.

**Files likely touched:**
- `src/components/design-system/Modal.tsx`
- `src/components/design-system/Drawer.tsx`
- `src/components/design-system/Toast.tsx`
- `src/components/design-system/Alert.tsx`
- `src/components/design-system/index.ts`

**Estimated scope:** Medium.

### Task 5: Redesign dashboard navigation and responsive shell

**Description:** Refine the authenticated dashboard shell, permission-aware navigation, workspace controls, search, notifications, shortcuts, export, and admin copilot. Preserve the existing shell's responsibility boundaries and available actions.

**Acceptance criteria:**
- [ ] Existing links, role/permission visibility, notification behavior, workspace selection, search, shortcuts, export, and copilot entry points still work.
- [ ] Desktop navigation is compact and consistent; mobile navigation remains discoverable and usable without horizontal overflow.
- [ ] Focus order, active route indication, accessible names, and narrow-screen layout are verified.

**Verification:** `npm run lint`; `npx tsc --noEmit`; `npm run build`; exercise navigation at desktop and mobile widths.

**Dependencies:** Tasks 1–4.

**Files likely touched:**
- `src/app/dashboard/layout.tsx`
- Existing dashboard shell/sidebar/header components identified by the layout
- Existing mobile navigation component used by the layout

**Estimated scope:** Medium.

## Checkpoint: Shared foundation

- [ ] Tasks 1–5 complete; `npm run lint`, `npx tsc --noEmit`, and `npm run build` pass.
- [ ] Existing route access and shared shell controls verified for relevant roles.
- [ ] Stop for user review before page-family redesign.

## Phase 2: Operational workflows

### Task 6: Redesign dashboard overview, operations, and analytics

**Description:** Migrate the primary dashboard, operations overview, and analytics routes to the shared page hierarchy while retaining existing queries, metric definitions, filters, and permission checks.

**Acceptance criteria:**
- [ ] `/dashboard`, `/operations`, and `/analytics` use consistent page framing and responsive layouts.
- [ ] Every displayed metric and chart remains tied to existing data and definitions; no invented metrics or totals are introduced.
- [ ] Existing filters, links, actions, empty/loading/error states, and role-based visibility remain intact.

**Verification:** `npm run lint`; `npx tsc --noEmit`; `npm run build`; inspect each route with available seeded/test data and empty states.

**Dependencies:** Task 5.

**Files likely touched:**
- `src/app/dashboard/page.tsx`
- `src/app/operations/page.tsx`
- `src/app/analytics/page.tsx`
- Existing overview/analytics components used by those pages

**Estimated scope:** Medium.

### Task 7: Improve shipment search, vehicle lookup, and list

**Description:** Redesign the shipment list and its existing VIN/auction-lot search and result presentation for rapid operational lookup.

**Acceptance criteria:**
- [ ] `/shipments` retains existing search, filters, sorting, pagination, row actions, exports, and responsive list/card behavior.
- [ ] VIN and auction lot lookup remain easy to find and preserve their existing search/data behavior.
- [ ] Results communicate existing shipment and vehicle information without fabricating missing values.

**Verification:** `npm run lint`; `npx tsc --noEmit`; run the existing shipment-list/search tests, if present; verify VIN and lot lookup manually.

**Dependencies:** Tasks 2–5.

**Files likely touched:**
- `src/app/shipments/page.tsx`
- `src/components/shipments/ShipmentsSearchPanel.tsx`
- `src/components/shipments/ShipmentsResultsPanel.tsx`
- `src/components/shipments/shipment-list-types.ts`

**Estimated scope:** Medium.

### Task 8: Redesign shipment creation and editing

**Description:** Update `/shipments/new` and `/shipments/[id]/edit` while preserving validation, permissions, API actions, VIN/lot autofill, document autofill, and existing form behavior.

**Acceptance criteria:**
- [ ] New and edit forms retain current fields, validation, save/cancel behavior, and authorization.
- [ ] Auction smart-fill and document auto-fill remain optional, explicit, and correctly populate existing fields.
- [ ] Narrow-screen form order, labels, validation feedback, and keyboard operation are verified.

**Verification:** `npm run lint`; `npx tsc --noEmit`; `npm run test:e2e -- --grep "shipment"`; manually check form validation and both autofill paths where service fixtures permit.

**Dependencies:** Tasks 2–4 and 7.

**Files likely touched:**
- `src/app/shipments/new/page.tsx`
- `src/app/shipments/[id]/edit/page.tsx`
- `src/components/shipments/AuctionSmartFillModal.tsx`
- `src/components/shipments/AiDocumentAutoFillDropzone.tsx`

**Estimated scope:** Medium.

### Task 9: Redesign shipment detail overview and timeline

**Description:** Refine the shipment detail page's core identity, current status, origin/destination, vehicle, container assignment, tracking milestones, and estimated arrival where available.

**Acceptance criteria:**
- [ ] `/shipments/[id]` makes current status, shipment route, assigned container, vehicle, existing milestones, and available ETA clear.
- [ ] Existing detail tabs, data hooks, workflow actions, and responsive behavior are preserved.
- [ ] Missing ETA or milestone data is represented honestly and does not create false completion states.

**Verification:** `npm run lint`; `npx tsc --noEmit`; `npm run test:e2e -- --grep "shipment"`; inspect detail states with complete and incomplete tracking data.

**Dependencies:** Tasks 3–5 and 8.

**Files likely touched:**
- `src/app/shipments/[id]/page.tsx`
- `src/components/shipments/ShipmentOverviewTab.tsx`
- `src/components/shipments/ShipmentDetailsTab.tsx`
- `src/components/shipments/ShipmentTimelineTab.tsx`
- `src/components/shipments/ShipmentMilestoneStepper.tsx`

**Estimated scope:** Medium.

### Task 10: Redesign shipment customer and activity tabs

**Description:** Update the customer, activity, company get-pass, company ledger, and unified timeline panels within shipment detail.

**Acceptance criteria:**
- [ ] Existing customer links, activity history, get-pass actions, ledger data, and event ordering remain unchanged.
- [ ] Sensitive customer/company information retains existing permission and partner-scope checks.
- [ ] Each tab has clear loading, empty, and error presentation using existing state.

**Verification:** `npm run lint`; `npx tsc --noEmit`; inspect authorized and restricted roles using existing fixtures.

**Dependencies:** Tasks 3, 5, and 9.

**Files likely touched:**
- `src/components/shipments/ShipmentCustomerTab.tsx`
- `src/components/shipments/ShipmentActivityTab.tsx`
- `src/components/shipments/ShipmentCompanyGetpassTab.tsx`
- `src/components/shipments/ShipmentCompanyLedgerTab.tsx`
- `src/components/shipments/UnifiedShipmentTimeline.tsx`

**Estimated scope:** Medium.

### Task 11: Redesign shipment billing and financial tabs

**Description:** Update shipment billing, financials, expense entry, and ledger-comparison experiences without changing calculations, billing source of truth, or write authorization.

**Acceptance criteria:**
- [ ] Approved shipment charges remain the billing source of truth; existing financial values and actions are unchanged.
- [ ] Expense and billing actions preserve validation, permissions, and API behavior.
- [ ] Currency, payment, charge, and ledger states are legible and never represented with invented totals.

**Verification:** `npm run lint`; `npx tsc --noEmit`; run focused financial tests and inspect shipment charge/expense flows.

**Dependencies:** Tasks 3, 4, and 9.

**Files likely touched:**
- `src/components/shipments/ShipmentBillingTab.tsx`
- `src/components/shipments/ShipmentFinancialsTab.tsx`
- `src/components/shipments/AddShipmentExpenseModal.tsx`
- `src/components/shipments/LedgerComparisonTable.tsx`

**Estimated scope:** Medium.

### Task 12: Redesign shipment document, damage, and photo tabs

**Description:** Refine existing shipment document, damage, photo gallery/lightbox, AI damage, and supporting overlay experiences.

**Acceptance criteria:**
- [ ] Upload, download, preview, gallery, lightbox, damage review, and AI-assisted actions retain current behavior and explicit user intent.
- [ ] Existing evidence and data are shown accurately; empty states do not imply a document or inspection exists.
- [ ] Controls remain accessible and usable on mobile, including preview dismissal and gallery navigation.

**Verification:** `npm run lint`; `npx tsc --noEmit`; exercise document, photo, and damage flows with existing fixtures.

**Dependencies:** Tasks 3–5 and 9.

**Files likely touched:**
- `src/components/shipments/ShipmentDocumentsTab.tsx`
- `src/components/shipments/ShipmentDamagesTab.tsx`
- `src/components/shipments/ShipmentPhotosTab.tsx`
- `src/components/shipments/PhotoGallery.tsx`
- `src/components/shipments/PhotoLightbox.tsx`

**Estimated scope:** Medium.

### Task 13: Redesign container list, details, and item creation

**Description:** Migrate container list, creation, details, and item-addition routes while preserving capacity/display rules, assignments, QR workflows, and authorization.

**Acceptance criteria:**
- [ ] `/containers`, `/containers/new`, `/containers/[id]`, and `/containers/[id]/items/new` retain existing search, actions, validation, and assignment behavior.
- [ ] Container identity, existing status, related shipments, and item data are clear on narrow and wide layouts.
- [ ] QR and batch-assignment features continue to behave as before.

**Verification:** `npm run lint`; `npx tsc --noEmit`; run existing container/assignment tests and check each route.

**Dependencies:** Tasks 2–5 and 9.

**Files likely touched:**
- `src/app/containers/page.tsx`
- `src/app/containers/new/page.tsx`
- `src/app/containers/[id]/page.tsx`
- `src/app/containers/[id]/items/new/page.tsx`
- `src/components/shipments/BatchAssignContainerModal.tsx`

**Estimated scope:** Medium.

### Task 14: Redesign dispatch, transit, and tracking experiences

**Description:** Migrate dispatch and transit lists/details, tracking, and tracking diagnostics while preserving dispatch workflow, transit assignment, provider integrations, and fallback behavior.

**Acceptance criteria:**
- [ ] `/dispatches`, `/dispatches/[id]`, `/transits`, `/transits/[id]`, `/dashboard/tracking`, and `/tracking-diagnostics` retain existing actions and permission boundaries.
- [ ] Existing tracking milestones and fallback states remain distinguishable; no tracking updates or ETA values are fabricated.
- [ ] Dispatch/transit status, relevant shipment/container links, and available tracking state are readable at mobile and desktop widths.

**Verification:** `npm run lint`; `npx tsc --noEmit`; `npm run test:e2e -- --grep "dispatch|transit|shipment"`; verify tracking fallback with available fixtures.

**Dependencies:** Tasks 3–5, 9, and 13.

**Files likely touched:**
- `src/app/dispatches/page.tsx`
- `src/app/dispatches/[id]/page.tsx`
- `src/app/transits/page.tsx`
- `src/app/transits/[id]/page.tsx`
- `src/app/tracking/page.tsx`

**Estimated scope:** Medium.

### Task 15: Redesign customer and partner administration

**Description:** Update customer list/create workflows and partner-portal administration list/create/detail/activity pages, preserving customer data scope, portal permissions, and existing activity/actions.

**Acceptance criteria:**
- [ ] `/customers`, `/customers/new`, `/partner-portals`, `/partner-portals/new`, `/partner-portals/[portalId]`, and `/partner-portals/[portalId]/activity` retain current workflows and access rules.
- [ ] Customer and portal lists preserve existing search, filters, pagination, and row actions.
- [ ] Detail and activity states present only available data and remain usable on mobile.

**Verification:** `npm run lint`; `npx tsc --noEmit`; exercise customer creation and authorized/restricted partner administration.

**Dependencies:** Tasks 2–5.

**Files likely touched:**
- `src/app/customers/page.tsx`
- `src/app/customers/new/page.tsx`
- `src/app/partner-portals/page.tsx`
- `src/app/partner-portals/new/page.tsx`
- `src/app/partner-portals/[portalId]/page.tsx`

**Estimated scope:** Medium.

## Checkpoint: Operations

- [ ] Tasks 6–15 complete; run `npm run lint`, `npx tsc --noEmit`, `npm run build`, and the shipment lifecycle E2E tests.
- [ ] Verify shipment VIN/lot search, autofill, detail tabs, container assignment, dispatch/transit, tracking fallback, and customer/partner scope.
- [ ] Stop for user review before finance and access-control page migration.

## Phase 3: Finance and access

### Task 16: Redesign finance overview, expenses, and transfers

**Description:** Migrate finance overview, expense entry, office expenses, and transfer workflows without changing amounts, account permissions, validation, or transactional behavior.

**Acceptance criteria:**
- [ ] `/finance`, `/finance/add-expense`, `/finance/office-expenses`, and `/finance/transfers` retain existing calculations, data access, and actions.
- [ ] Expense/transfer forms expose validation and status clearly; financial information remains accurately labeled.
- [ ] Empty and error states do not present invented balances, totals, or transactions.

**Verification:** `npm run lint`; `npx tsc --noEmit`; run focused finance tests and inspect role-scoped forms/lists.

**Dependencies:** Tasks 2–5 and 11.

**Files likely touched:**
- `src/app/finance/page.tsx`
- `src/app/finance/add-expense/page.tsx`
- `src/app/finance/office-expenses/page.tsx`
- `src/app/finance/transfers/page.tsx`

**Estimated scope:** Medium.

### Task 17: Redesign ledger and payment workflows

**Description:** Update the transaction ledger, payment entry, and user/company ledger pages, preserving transaction semantics, recalculation, and finance permissions.

**Acceptance criteria:**
- [ ] `/finance/ledger`, `/finance/record-payment`, `/finance/admin/ledgers`, and `/finance/admin/ledgers/[userId]` retain current filters, actions, calculations, and access checks.
- [ ] Ledger balances continue to recalculate transactionally; visual work does not change write paths or arithmetic.
- [ ] Payment and ledger entries clearly distinguish existing statuses and data.

**Verification:** `npm run lint`; `npx tsc --noEmit`; run ledger/payment tests; verify recalculation and permission behavior with existing fixtures.

**Dependencies:** Tasks 3–5, 11, and 16.

**Files likely touched:**
- `src/app/finance/ledger/page.tsx`
- `src/app/finance/record-payment/page.tsx`
- `src/app/finance/admin/ledgers/page.tsx`
- `src/app/finance/admin/ledgers/[userId]/page.tsx`

**Estimated scope:** Medium.

### Task 18: Redesign invoices and aging reports

**Description:** Migrate invoice list/create/detail and aging report experiences while preserving status transitions, PDF/preview actions, and invoice edit/delete rules.

**Acceptance criteria:**
- [ ] `/invoices`, `/invoices/new`, `/invoices/[id]`, and `/finance/reports/aging` retain existing data, calculations, actions, and permissions.
- [ ] Issued invoices still must be reversed before editing; only DRAFT/PENDING invoices can be deleted.
- [ ] Invoice totals, aging, due dates, and status are not fabricated or recalculated by presentation code.

**Verification:** `npm run lint`; `npx tsc --noEmit`; `npm run test:e2e -- --grep "invoice|pdf"`; exercise permitted and disallowed invoice actions.

**Dependencies:** Tasks 3–5, 11, and 17.

**Files likely touched:**
- `src/app/invoices/page.tsx`
- `src/app/invoices/new/page.tsx`
- `src/app/invoices/[id]/page.tsx`
- `src/app/finance/reports/aging/page.tsx`

**Estimated scope:** Medium.

### Task 19: Redesign finance reports and price comparison

**Description:** Update finance report and price-comparison routes, retaining current report definitions, filters, export behavior, and source data.

**Acceptance criteria:**
- [ ] `/finance/reports` and `/finance/price-comparison` retain current report data, formulas, filters, and export actions.
- [ ] Tables and charts remain responsive and explain existing units/periods without inventing operational metrics.
- [ ] Loading, empty, and error states are consistent with shared components.

**Verification:** `npm run lint`; `npx tsc --noEmit`; check report filters, exports, and narrow-screen rendering.

**Dependencies:** Tasks 3–5 and 16–18.

**Files likely touched:**
- `src/app/finance/reports/page.tsx`
- `src/app/finance/price-comparison/page.tsx`

**Estimated scope:** Small.

### Task 20: Redesign banking and company finance

**Description:** Migrate banking/Finicity return, companies list, and company detail finance routes, preserving third-party connection flows and customer/company scoping.

**Acceptance criteria:**
- [ ] `/finance/banking`, `/finance/banking/finicity-return`, `/finance/companies`, and `/finance/companies/[id]` retain connection, return, list, and detail behavior.
- [ ] Account/connection status and company financial data are displayed only from existing sources and remain permission-scoped.
- [ ] External-service error/return states are clear and do not imply a successful connection when one failed.

**Verification:** `npm run lint`; `npx tsc --noEmit`; use existing integration mocks/fixtures and verify success/error return states where available.

**Dependencies:** Tasks 3–5 and 16–19.

**Files likely touched:**
- `src/app/finance/banking/page.tsx`
- `src/app/finance/banking/finicity-return/page.tsx`
- `src/app/finance/companies/page.tsx`
- `src/app/finance/companies/[id]/page.tsx`

**Estimated scope:** Medium.

### Task 21: Redesign user management and profile

**Description:** Update user list/create/detail/edit and account profile routes while retaining authentication, role management, permission checks, and existing validations.

**Acceptance criteria:**
- [ ] `/users`, `/users/new`, `/users/[id]`, `/users/[id]/edit`, and `/profile` preserve all existing fields, actions, and authorization.
- [ ] Role and access controls remain explicit and are not weakened or made visible to unauthorized users.
- [ ] Forms and profile layouts remain usable by keyboard and at mobile widths.

**Verification:** `npm run lint`; `npx tsc --noEmit`; exercise user/profile forms and role visibility with existing test accounts.

**Dependencies:** Tasks 2–5.

**Files likely touched:**
- `src/app/users/page.tsx`
- `src/app/users/new/page.tsx`
- `src/app/users/[id]/page.tsx`
- `src/app/users/[id]/edit/page.tsx`
- `src/app/profile/page.tsx`

**Estimated scope:** Medium.

## Checkpoint: Finance and access

- [ ] Tasks 16–21 complete; run `npm run lint`, `npx tsc --noEmit`, `npm run build`, and relevant finance/invoice tests.
- [ ] Confirm charge, invoice, ledger, authorization, and company/customer-scoping invariants.
- [ ] Stop for user review before remaining portal, authentication, public, and support routes.

## Phase 4: Partner, authentication, public, and support routes

### Task 22: Redesign partner portal routes

**Description:** Migrate all partner-facing portal list/detail, activity, customer, finance, member, and settings routes with the same visual foundation but distinct partner-specific information architecture.

**Acceptance criteria:**
- [ ] `/portal/[portalId]`, `/portal/[portalId]/activity`, `/portal/[portalId]/customers`, `/portal/[portalId]/finance`, `/portal/[portalId]/finance/[customerId]`, `/portal/[portalId]/members`, `/portal/[portalId]/settings`, `/portal/[portalId]/shipments`, and `/portal/[portalId]/shipments/[shipmentId]` are redesigned.
- [ ] Partner data remains scoped exactly as before; no internal dashboard-only data or actions leak into portal views.
- [ ] Shipment and finance views retain existing filters, pagination, data, and allowed actions at mobile and desktop widths.

**Verification:** `npm run lint`; `npx tsc --noEmit`; `npm run test:e2e -- --grep "portal|shipment"`; verify partner-scoped fixtures and forbidden data/actions.

**Dependencies:** Tasks 5, 7–18, and 20.

**Files likely touched:**
- `src/app/portal/page.tsx`
- `src/app/portal/activity/page.tsx`
- `src/app/portal/customers/page.tsx`
- `src/app/portal/finance/page.tsx`
- `src/app/portal/shipments/page.tsx`

**Estimated scope:** Medium.

### Task 23: Redesign authentication routes

**Description:** Migrate sign-in, sign-up, and simple login while preserving authentication, redirects, validation, and all existing security boundaries.

**Acceptance criteria:**
- [ ] `/auth/signin`, `/auth/signup`, and `/auth/simple-login` use the shared design system.
- [ ] Authentication, redirects, error handling, validation, and authorization behavior are unchanged.
- [ ] Forms are responsive, keyboard accessible, and retain clear validation and error states.

**Verification:** `npm run lint`; `npx tsc --noEmit`; `npm run test:e2e`; verify auth redirects with existing fixtures.

**Dependencies:** Tasks 1–4.

**Files likely touched:**
- `src/app/auth/signin/page.tsx`
- `src/app/auth/signup/page.tsx`
- `src/app/simple-login/page.tsx`

**Estimated scope:** Small.

### Task 24: Redesign public landing and information pages

**Description:** Migrate the landing page, privacy/legal page, offline page, public partner portal site, and services page without changing public data access, legal copy, or page behavior.

**Acceptance criteria:**
- [ ] `/`, `/legal/app-privacy-policy`, `/offline`, `/portal-site/[portalId]`, and `/services` use consistent typography, layout, and responsive states.
- [ ] Legal content, public portal scoping, and existing links/actions remain unchanged.
- [ ] No placeholder customer, shipment, or performance claims are introduced.

**Verification:** `npm run lint`; `npx tsc --noEmit`; `npm run build`; inspect each route at desktop and mobile widths.

**Dependencies:** Tasks 1–4.

**Files likely touched:**
- `src/app/page.tsx`
- `src/app/legal/app-privacy-policy/page.tsx`
- `src/app/offline/page.tsx`
- `src/app/portal-site/[portalId]/page.tsx`
- `src/app/services/page.tsx`

**Estimated scope:** Medium.

### Task 25: Redesign public communication and tracking routes

**Description:** Update public tracking and Telegram support routes while retaining their current integration, lookup, and error behavior.

**Acceptance criteria:**
- [ ] `/tracking`, `/telegram`, and `/telegram-app` retain their existing route behavior and use the shared visual system.
- [ ] Tracking results and communication status are shown only when supplied by existing integrations.
- [ ] Public forms and actions remain responsive and keyboard accessible.

**Verification:** `npm run lint`; `npx tsc --noEmit`; inspect available integration success and error states with existing fixtures.

**Dependencies:** Tasks 1–4 and 14.

**Files likely touched:**
- Existing public `/tracking` route module
- `src/app/telegram/page.tsx`
- `src/app/telegram-app/page.tsx`

**Estimated scope:** Small.

### Task 26: Redesign configuration and integration settings

**Description:** Finish dashboard settings, tracking API configuration, and call-agent routes while preserving integration behavior, credential protection, and settings authorization.

**Acceptance criteria:**
- [ ] `/settings`, `/settings/tracking-apis`, and `/settings/call-agent` use shared page framing and form states.
- [ ] Existing settings, integration actions, permissions, validation, and error handling are unchanged.
- [ ] Sensitive configuration is not exposed by UI changes or debugging content.

**Verification:** `npm run lint`; `npx tsc --noEmit`; inspect permitted settings roles and integration error states.

**Dependencies:** Tasks 2–5 and 14.

**Files likely touched:**
- `src/app/settings/page.tsx`
- `src/app/settings/tracking-apis/page.tsx`
- `src/app/settings/call-agent/page.tsx`

**Estimated scope:** Small.

### Task 27: Redesign dashboard document and support routes

**Description:** Migrate document management, company get-pass, AI logs, and MCP support pages, retaining existing data, actions, and permission checks.

**Acceptance criteria:**
- [ ] `/documents`, `/company-getpasses`, `/ai-logs`, and `/mcp` use consistent page framing and shared loading/empty/error states.
- [ ] Existing document and get-pass actions, log visibility, and permissions remain unchanged.
- [ ] Sensitive support data remains protected; no new operational data is invented.

**Verification:** `npm run lint`; `npx tsc --noEmit`; inspect permitted support roles and empty/error states.

**Dependencies:** Tasks 3–5 and 21.

**Files likely touched:**
- `src/app/documents/page.tsx`
- `src/app/company-getpasses/page.tsx`
- `src/app/ai-logs/page.tsx`
- `src/app/mcp/page.tsx`

**Estimated scope:** Medium.

## Phase 5: Regression and final audit

### Task 28: Verify complete route, responsive, and accessibility coverage

**Description:** Walk the complete route inventory and audit visual consistency, responsive behavior, interaction states, keyboard use, and authorization boundaries after all family migrations.

**Acceptance criteria:**
- [ ] All 74 routes in the route coverage inventory have been reviewed at desktop and mobile widths.
- [ ] Shared controls, typography, spacing, page headers, tables, status badges, and loading/empty/error states are consistent.
- [ ] Keyboard focus, accessible labels, dialogs, tables, and responsive overflow are checked; findings are fixed in the relevant task slice.

**Verification:** `npm run lint`; `npx tsc --noEmit`; `npm run test:e2e`; perform route-by-route visual and keyboard audit.

**Dependencies:** Tasks 1–27.

**Files likely touched:** Only route/components with audit findings; no broad restyling without evidence.

**Estimated scope:** Medium.

### Task 29: Run final regression and document results

**Description:** Execute the complete project validation set and existing core workflow checks, record any environment-dependent skips, and confirm the final design remains within approved scope.

**Acceptance criteria:**
- [ ] Existing unit/integration and E2E coverage passes, including shipment lifecycle and PDF preview where configuration permits.
- [ ] Lint, type-check, production build, and responsive/accessibility audit outcomes are recorded accurately.
- [ ] No unrelated backend, schema, native-app, API, authorization, or dependency changes are included.

**Verification:** `npm run lint`; `npx tsc --noEmit`; `npm test`; `npm run test:e2e`; `npm run build`.

**Dependencies:** Task 28.

**Files likely touched:** Test files only for focused coverage gaps exposed by the redesign.

**Estimated scope:** Small.

## Checkpoint: Complete

- [ ] All tasks and acceptance criteria are complete.
- [ ] Final validation commands and any limitations are reported.
- [ ] Obtain human approval of the final UI/UX audit before release.
