# Implementation Plan: Jacxi Shipping Platform Redesign

Source spec: [2026-12-05-jacxi-shipping-platform-redesign-design.md](../docs/superpowers/specs/2026-12-05-jacxi-shipping-platform-redesign-design.md)

## Overview

Redesign the 74 existing web routes as one coherent logistics SaaS product, keeping the Next.js 16, React 19, TypeScript, Tailwind CSS 4, and MUI 7 stack. Preserve the existing URLs, permission checks, APIs, business workflows, financial rules, partner scoping, and data. This plan covers the web app only; the native Expo app is excluded. No production code changes are authorized until this plan is reviewed and approved.

## Audit and Route Coverage

The route audit found 53 dashboard routes, 10 partner-portal routes, 3 authentication routes, and 8 public/support routes. Redesign work is divided by workflow and page family; together, the tasks cover:

| Route family | Existing routes covered |
|---|---|
| Dashboard shell | `/dashboard`, `/dashboard/operations`, `/dashboard/analytics`, `/dashboard/profile`, `/dashboard/settings`, `/dashboard/settings/call-agent`, `/dashboard/settings/tracking-apis`, `/dashboard/ai-logs`, `/dashboard/mcp`, `/dashboard/documents`, `/dashboard/company-getpasses`, `/dashboard/tracking-diagnostics` |
| Shipments and vehicles | `/dashboard/shipments`, `/dashboard/shipments/new`, `/dashboard/shipments/[id]`, `/dashboard/shipments/[id]/edit`; includes all existing shipment detail tabs and vehicle/auction lookup |
| Containers, dispatch, transit | `/dashboard/containers`, `/dashboard/containers/new`, `/dashboard/containers/[id]`, `/dashboard/containers/[id]/items/new`, `/dashboard/dispatches`, `/dashboard/dispatches/[id]`, `/dashboard/transits`, `/dashboard/transits/[id]` |
| Tracking | `/dashboard/tracking`, `/dashboard/tracking-diagnostics` |
| Customers and partner administration | `/dashboard/customers`, `/dashboard/customers/new`, `/dashboard/partner-portals`, `/dashboard/partner-portals/new`, `/dashboard/partner-portals/[portalId]`, `/dashboard/partner-portals/[portalId]/activity` |
| Finance and invoices | `/dashboard/finance`, `/dashboard/finance/add-expense`, `/dashboard/finance/admin/ledgers`, `/dashboard/finance/admin/ledgers/[userId]`, `/dashboard/finance/banking`, `/dashboard/finance/banking/finicity-return`, `/dashboard/finance/companies`, `/dashboard/finance/companies/[id]`, `/dashboard/finance/ledger`, `/dashboard/finance/office-expenses`, `/dashboard/finance/price-comparison`, `/dashboard/finance/record-payment`, `/dashboard/finance/reports`, `/dashboard/finance/reports/aging`, `/dashboard/finance/transfers`, `/dashboard/invoices`, `/dashboard/invoices/new`, `/dashboard/invoices/[id]` |
| Users | `/dashboard/users`, `/dashboard/users/new`, `/dashboard/users/[id]`, `/dashboard/users/[id]/edit` |
| Partner portal | `/portal/[portalId]`, `/portal/[portalId]/activity`, `/portal/[portalId]/customers`, `/portal/[portalId]/finance`, `/portal/[portalId]/finance/[customerId]`, `/portal/[portalId]/members`, `/portal/[portalId]/settings`, `/portal/[portalId]/shipments`, `/portal/[portalId]/shipments/[shipmentId]` |
| Authentication | `/auth/signin`, `/auth/signup`, `/auth/simple-login` |
| Public and support | `/`, `/legal/app-privacy-policy`, `/offline`, `/portal-site/[portalId]`, `/services`, `/telegram`, `/telegram-app`, `/tracking` |

Notifications and account/workspace controls are part of the shared dashboard shell rather than separate routes. Shipment detail includes its existing overview, details, timeline/activity, customer, billing/financial, company get-pass/ledger, document, damage, and photo experiences.

## Architecture Decisions

- Treat `src/app/globals.css` as the runtime design-token source and reconcile `docs/DESIGN_SYSTEM.txt` to the actual theme/provider implementation; do not recreate or duplicate the theme system.
- Extend the existing shared design-system components and provider composition. Keep current MUI/Tailwind usage and dependencies unless source inspection proves a dependency is necessary.
- Redesign route modules and their existing components in workflow-sized slices, retaining their current data fetching, actions, URLs, and authorization boundaries.
- Keep operational data truthful: no fabricated shipment milestones, financial totals, metrics, or tracking states. Use existing data and explicit empty/loading/error states.
- Preserve key invariants: approved shipment charges remain the billing source of truth; issued invoices must be reversed before editing; only DRAFT/PENDING invoices may be deleted; ledger balances recalculate transactionally.
- Follow `AGENTS.md` and the installed Next.js guidance under `node_modules/next/dist/docs/` before any implementation. The runtime CSS and provider, rather than stale documentation, determine the current baseline.
- Work in the existing web app only. Do not modify the Expo/native app, backend/API behavior, or database schema as part of this visual redesign.

## Task List

The implementation checklist, acceptance criteria, dependencies, and verification commands are recorded in [todo.md](./todo.md).

### Phase 1: Shared foundation
- [ ] Tasks 1–3: runtime tokens and reusable interaction/data-display states.
- [ ] Tasks 4–5: permission-aware responsive application shell.

### Checkpoint: Shared foundation
- [ ] Existing shared components and shell preserve keyboard use, responsive navigation, permissions, and current actions.
- [ ] `npm run lint`, `npx tsc --noEmit`, and `npm run build` pass.
- [ ] Human review before beginning page-family migration.

### Phase 2: Operational workflows
- [ ] Tasks 6–15: dashboard, shipments/vehicle lookup and detail, containers, dispatch, transit, tracking, customers, and partner administration.

### Checkpoint: Operations
- [ ] Existing shipment lifecycle E2E coverage passes; VIN/lot lookup, shipment autofill, container assignment, dispatch/transit actions, and tracking fallback remain functional.
- [ ] Lint, type-check, build, and the relevant E2E tests pass.
- [ ] Human review before continuing.

### Phase 3: Finance and access
- [ ] Tasks 16–21: financial overview/expenses, ledger, invoices, banking, company/customer finance, and user management.

### Checkpoint: Finance and access
- [ ] Invoice and ledger invariants are preserved; finance and account pages retain authorization and data scoping.
- [ ] Lint, type-check, build, relevant tests, and a finance workflow review pass.
- [ ] Human review before portal and public page migration.

### Phase 4: Partner, authentication, public, and support
- [ ] Tasks 22–27: partner portal, authentication, public routes, settings, and remaining dashboard support routes.

### Phase 5: Regression and final audit
- [ ] Tasks 28–29: verify complete route coverage, responsive behavior, accessibility, and existing workflows; resolve regressions.

### Checkpoint: Complete
- [ ] All 74 routes meet the approved design direction and preserve their existing behavior.
- [ ] `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run test:e2e`, and `npm run build` pass, with any environment-dependent skips documented.
- [ ] Review desktop and mobile layouts, loading/empty/error states, keyboard navigation, and permission-scoped views.
- [ ] Human accepts the final UI/UX audit before release.

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| The 74 routes rely on different legacy patterns and provider data. | High | Migrate by workflow, inspect route dependencies before touching them, and preserve existing hooks/actions. |
| Shared styles or shell changes cause regressions across many routes. | High | Build the shared foundation first; checkpoint and run lint/type-check/build before migration. |
| Shipment detail has many embedded operational and financial tabs. | High | Split its existing tabs into discrete tasks and retain their workflow-specific components and E2E coverage. |
| Financial screens encode non-obvious business rules. | High | Treat stated invoice, charge, and ledger invariants as non-negotiable acceptance criteria; avoid changing APIs or calculations. |
| Role-specific and partner-scoped screens may expose inappropriate controls or data. | High | Preserve existing server/client authorization and partner scoping; explicitly test role boundaries rather than inferring access from appearance. |
| Some routes may depend on external services or production-only configuration. | Medium | Use existing fixtures/mocks and document any environment-dependent verification not possible locally. |
| The design-system documentation does not match the live implementation. | Medium | Reconcile docs against `globals.css`, providers, and installed Next.js guidance before broad styling changes. |

## Open Questions

- None. Scope, visual direction, constraints, and no-implementation-before-approval gate are established by the approved specification and conversation.
