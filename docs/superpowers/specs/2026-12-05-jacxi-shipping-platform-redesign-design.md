# Jacxi Shipping Platform Redesign

**Status:** Design reviewed by an independent builder; implementation is gated on explicit user approval  
**Date:** 2026-12-05

## Summary

Redesign the existing Jacxi Shipping web platform as one coherent, operationally focused logistics product. Keep the current application architecture, URLs, backend contracts, access controls, and business behavior. First establish a consistent visual foundation and application shell, then migrate existing pages in related workflow families. This is a presentation and interaction redesign, not a rewrite of the shipping platform.

The disposable concept at `.superpowers/brainstorm/524-1796466065/content/platform-mockup.html` illustrates the direction and major page families. Its records and actions are illustrative only; it is not a product implementation or a source of business data.

## Audit findings

- The web application uses Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4, and MUI 7. The backend uses Prisma 6 and PostgreSQL.
- The route inventory contains 74 web pages: 53 dashboard routes, 10 partner-portal routes, 3 authentication routes, and 8 public/support routes. Preserve their current paths and access behavior.
- The dashboard shell already provides a header, role-aware sidebar, mobile bottom navigation, workspace tray, global search, notifications, keyboard shortcuts, export, and admin copilot. Retain these working capabilities and their permission checks.
- A reusable design-system component set already exists in `src/components/design-system/` for actions, forms, status, feedback, layout, tables, overlays, and loading states. Reuse it and extend only where the audit shows a real gap.
- `src/app/globals.css` is the current runtime token source. It defines a light palette including gold `#D4AF37`, background `#F9FAFB`, panel `#FFFFFF`, border `#E5E7EB`, primary text `#1C1C1E`, and secondary text `#5F6368`; it also includes a dark theme, responsive rules, focus styling, reduced-motion handling, and touch-target rules.
- `docs/DESIGN_SYSTEM.txt` has drifted: it points to a missing theme file and deleted token directory, and some documented elevations and color usage do not match the current runtime source. Align it with the verified implementation during the implementation phase; do not treat stale documentation as runtime truth.
- The primary interface should be light by default, minimal, dense enough for operations, and restrained in its use of brand gold. Keep the existing dark theme working.
- Vehicle lookup, shipment creation and tracking, dispatch/transit, customer records, partner portal, and finance are existing workflows to preserve. Finance rules include approved shipment charges as the billing source of truth, reversing issued invoices before editing, deletion restrictions for invoices, and transactional ledger-balance recalculation.
- The separate Expo mobile application is not part of this web-platform redesign.

## Goals

1. Make visual hierarchy, spacing, controls, tables, feedback, and navigation consistent across all existing web page families.
2. Make high-frequency shipping operations easy to scan and act on, especially VIN/auction-lot lookup, shipment status, container assignment, tracking milestones, and customer history.
3. Keep real data, authorization, error handling, and business rules authoritative; improve their presentation without fabricating or weakening them.
4. Make layouts usable with keyboard, assistive technology, touch, and narrow viewports.
5. Improve maintainability by building on the existing design-system components and aligning CSS, MUI, Tailwind, and design documentation around the verified runtime tokens.

## Non-goals

- Replacing or redesigning the backend, database schema, API contracts, authentication provider, authorization model, or domain state machines.
- Adding routes, business capabilities, metrics, shipment facts, customer records, or API integrations not already present.
- Redesigning the native Expo app.
- Replacing the whole component library, adding a new UI dependency, or introducing a new global state or data-fetching architecture.
- Changing how billing, ledger balances, dispatch, partner access, or tracking fallbacks work.
- Making dark mode the default or removing existing dark-mode support.

## Approaches

1. **Shared foundation, then page-family migrations (selected).** First align tokens, shared components, and the dashboard shell; then migrate cohesive workflow families and validate each slice. This keeps design consistent while preserving existing behavior and allowing regressions to be caught at the family level. This matches the already-selected execution direction.
2. **Route-by-route redesign.** Update each page independently. This offers small, isolated page changes, but duplicates component work, makes cross-page consistency harder, and delays fixing shared shell issues.
3. **One platform-wide rewrite.** Replace the shell and all pages in a single sweep. This appears faster but concentrates regression risk across 74 routes, makes existing workflow preservation difficult to verify, and does not fit the repository's existing reusable components.

The shared-foundation-first approach is the best fit because the application already has a token source, design-system components, and a working permission-aware shell; the redesign can improve those in place and preserve feature behavior while migrating complete workflows.

## Design direction

### Principles

- Calm, precise enterprise logistics software: neutral surfaces, clear navy/ink hierarchy, restrained Jacxi gold, thin borders, and minimal elevation.
- Operational content before decoration. Avoid generic metric-card grids when a table, timeline, actionable queue, or concise summary better serves the task.
- Use semantic color and text together for status; never rely on color alone.
- Give each screen one clear primary action, with secondary actions visually quieter.
- Keep forms visibly labelled, validate near the relevant field, preserve entered values when safe, and explain loading, empty, and error states.
- Prefer short, purposeful transitions. Honor `prefers-reduced-motion`.

### Palette and tokens

The following is a direction, not permission to introduce a second token system. Reconcile it with the current source of truth before implementation:

| Role | Direction |
|---|---|
| Brand accent | Existing Jacxi gold `#D4AF37`, used selectively |
| App background | Existing soft neutral `#F9FAFB` |
| Primary surface | Existing white `#FFFFFF` |
| Border | Existing neutral `#E5E7EB` |
| Primary text | Deep navy/ink hierarchy, as requested; the current `#1C1C1E` token is the baseline to compare against during the usage and contrast audit |
| Secondary text | Existing neutral `#5F6368` |

Use the existing semantic success, warning, error, and info colors for business states. Before changing token values or component variants, inspect actual use and test contrast. Gold must not be used for small text on white unless the measured contrast passes; a gold-filled primary action should use an accessible dark foreground rather than assuming white text is legible. Retain an accessible dark palette.

### Type, density, and shape

- Use the already-loaded local font stack; resolve the current CSS/MUI font mismatch instead of adding a remote font or another dependency.
- Keep body copy comfortably readable, with a compact but clear scale for tables, metadata, and labels. Do not make uppercase, widely tracked micro-labels the default for ordinary content.
- Use tabular numerals for aligned amounts, identifiers, and quantities where supported.
- Keep the existing 4px spacing basis and responsive page padding, but favor consistent compact operational rhythm over large empty card layouts.
- Prefer 1px borders and quiet resting states. Reduce excessive rounding and hover lift where they distract from scanning; preserve existing component APIs unless changes are needed for consistency.

## Application structure and page coverage

### Shared dashboard shell

Refresh the existing shell, not replace it. Preserve role- and permission-aware navigation, all current destinations, active-route context, global search, notifications, workspace selection, keyboard help, export, and admin copilot. Keep the mobile navigation and ensure its labels are available to assistive technology. Do not expose links or actions to users who currently lack permission.

Conceptual desktop layout:

```text
┌───────────────────────────────────────────────────────────────┐
│ Header: workspace | global search | help | notifications | me │
├───────────────┬───────────────────────────────────────────────┤
│ Role-aware    │ Breadcrumb / page title / contextual actions  │
│ navigation    │                                               │
│               │ Operational content: table, timeline, form,   │
│               │ or focused summary using real application data│
└───────────────┴───────────────────────────────────────────────┘
```

On small screens, retain the established mobile navigation behavior, stack page-header actions, use mobile-friendly record summaries where an existing table is too wide, and avoid page-level horizontal overflow.

### Page-family requirements

Every current route in each family is in scope; this list groups routes by user workflow rather than replacing the route inventory.

| Family | UX requirements and preserved behavior |
|---|---|
| Public website and support | Refresh the existing landing and support pages with a clear shipping value proposition, concise service information, and existing contact/CTA destinations. Do not invent testimonials, service claims, or coverage. Keep the existing route structure. |
| Authentication and account | Redesign sign-in, recovery, invitation, and account entry screens without changing auth providers, callbacks, validation, or authorization. Clearly show field labels, inline errors, and submission state. |
| Operations overview | Use only existing operational sources. Prefer a small number of useful queues and summaries over repetitive cards. Retain current links and role-based visibility. |
| Vehicle management and lookup | Make VIN and auction-lot lookup prominent, keyboard accessible, and easy to use. Preserve existing lookup integrations, result behavior, errors, and vehicle-management actions. |
| Shipments and tracking | Make current status, origin, destination, vehicle, container assignment, milestones, and estimated arrival easy to find when the underlying record provides them. Preserve search, filters, pagination, QR scanning, and tracking fallback behavior. Never infer a missing status or ETA. |
| Containers and dispatch | Improve assignment and dispatch scanning while preserving existing assignment, transit, and dispatch transitions, validation, and permissions. |
| Customers and dossier | Present the existing customer record as a coherent dossier with clear routes to vehicles, containers, invoices, payments, and shipment history. Show only available and authorized data; do not synthesize totals or history. |
| Invoices, payments, and ledger | Improve readability of amounts, dates, status, source shipment, and reconciliation context. Preserve approved-shipment-charge billing, issued-invoice reversal requirements, DRAFT/PENDING deletion restrictions, and transactional balance recalculation. |
| Partner portal | Preserve the separate partner experience, its current route structure, scoped data, and permissions. Apply shared visual language without accidentally exposing dashboard-only navigation or customer records. |
| Analytics and reports | Keep existing report definitions, filters, exports, and data sources. Clarify time ranges and labels; make charts understandable without color alone. Do not add ungrounded KPIs or alter calculations. |
| Users, notifications, settings | Retain all current admin/user-management controls, account settings, notification actions, and permission checks. Clearly distinguish saved, pending, and failed states. |

### High-frequency workflow

Preserve the current behavior and make the interface easier to follow through the existing steps:

1. Search by VIN or auction lot and review the returned vehicle.
2. Start or continue the existing shipment workflow; preserve its current autofill and validation.
3. View shipment status and available vehicle, origin/destination, and container details.
4. Follow actual tracking milestones and dispatch/transit actions, including the existing fallback behavior.
5. Reach the customer dossier and its related records through existing routes and permissions.

This design does not add a new API workflow, status, estimated arrival calculation, or data source.

## Design-system implementation strategy

1. Audit actual token definitions and component use in `src/app/globals.css`, the real theme/provider locations, and `src/components/design-system/`. Reconcile the stale `docs/DESIGN_SYSTEM.txt` references.
2. Establish one runtime token source with matching MUI and Tailwind mappings; preserve the current gold brand, semantic status palette, and dark theme unless a contrast or consistency correction is required.
3. Refine existing shared components before adding primitives: page headers, surfaces, buttons, form controls, tables, status badges, breadcrumbs, responsive record cards, modals/drawers, loading, empty, and error states.
4. Migrate the shared application shell, then implement page families in workflow order. Keep the change reviewable and run focused validation per slice; do not mechanically restyle every route in one unverified sweep.
5. Update the design-system documentation alongside the source so it describes actual runtime behavior.

New component APIs should remain small and composable. Do not create a second implementation beside an existing design-system component merely for visual convenience.

## Accessibility and responsive requirements

- Target WCAG 2.2 AA for affected web pages: sufficient text and non-text contrast, visible keyboard focus, semantic headings and landmarks, labelled controls, useful accessible names, and status announcements where needed.
- Preserve the global skip link and reduced-motion behavior. No interaction may depend solely on hover, color, or an icon without a name.
- Maintain at least 44×44px touch targets for primary mobile controls, with adequate separation. Keep form inputs at a mobile-safe size.
- Validate at 375px, 390px, 768px, 1024px, and 1440px. Avoid document-level horizontal scrolling; use established responsive table/card patterns for wide records.
- Keep long VINs, lot numbers, customer names, currencies, and status labels readable without clipping or breaking the action flow.
- Keep charts and shipment milestones understandable to screen readers and in grayscale; expose labels and values in addition to visual encodings.

## Constraints and invariants

- Preserve all existing web routes, route parameters, deep links, and route-specific authorization.
- Preserve the current stack, shared components, API behavior, data-fetching ownership, server/client boundaries, and loading/error behavior unless a focused fix is required by the redesign.
- Do not seed illustrative prototype records into the application or present fabricated figures as real operations data.
- Do not weaken authentication, authorization, validation, role filtering, or partner scoping.
- Keep existing sorting, filtering, pagination, QR lookup, lookup-provider errors, exports, and tracking fallbacks. Only offer table capabilities supported by the current page/API.
- Keep financial business invariants unchanged.
- Avoid dependency additions. Follow the repository's Next.js 16 guidance under `node_modules/next/dist/docs/` before writing implementation code; this version has project-specific breaking changes.
- Preserve unrelated working-tree changes and pre-existing deletions.

## Validation and acceptance criteria

The redesign is acceptable when all the following hold:

1. The existing 74 web pages have been reviewed and migrated to the shared direction; no existing route is left with the old visual system merely because it was not in the prototype.
2. Current URLs, navigation, permissions, API contracts, and the audited business rules remain intact.
3. VIN/lot lookup, shipment creation/autofill, search/filter/pagination, QR scanning, tracking fallback, dispatch/transit, partner scoping, invoice restrictions, and ledger recalculation continue to work.
4. No illustrative values from the prototype are exposed as production records or metrics.
5. Shared controls and page families use the verified tokens/components; status, empty, loading, and error states are consistent.
6. Keyboard, screen-reader naming, focus visibility, target sizing, contrast, reduced motion, and the listed viewport widths pass a final UI review.
7. Relevant tests and repository checks pass. Use the exact scripts documented by the repository; at minimum run the focused tests for changed flows, lint, TypeScript checking, and production build. Run applicable end-to-end workflows where configured and report anything unavailable rather than implying it passed.
8. A final audit checks every route family and representative permission roles in both desktop and mobile layouts.

## Rollout sequence

1. Shared tokens, typography mapping, component consistency, and dashboard shell.
2. Vehicle search, vehicles, shipments, tracking, containers, and dispatch as one operational workflow slice.
3. Customer list and dossier, then partner portal.
4. Invoices, payments, ledger, analytics, notifications, users, and settings.
5. Public/support and authentication pages.
6. Full-route responsive, accessibility, workflow, and regression review; update design-system documentation.

The sequence does not imply new routes or business functionality. Preserve all working features during each slice, and do not leave the platform half-migrated at completion.

## Review gate

The independent builder review found no important unanswered questions. This document defines the proposed direction and acceptance criteria; it is not approval to change production UI. Obtain the user's explicit approval before planning or implementing the redesign.
