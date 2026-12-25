# JACXI Landing Page Enhancements Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Improve JACXI's landing page for trust, route discovery, estimate clarity, lead conversion, mobile pacing, SEO, and measurable analytics.

**Architecture:** Centralize static route facts and label rules in a shared landing-data module, then update the existing App Router sections and public APIs around that contract. Keep real-time claims disabled unless they are backed by existing APIs or database data.

**Tech Stack:** Next.js 16 App Router, React 19, Tailwind CSS, Zod, React Hook Form, Vercel Analytics, Vitest-style Node test runner via `tsx --test`, GSAP.

**Spec:** `docs/superpowers/specs/2026-12-25-landing-page-enhancements-design.md`

## Global Constraints

- No fabricated live shipment counts, statuses, update times, testimonials, or claims.
- Estimates must be labelled estimates; firm lane pricing is only dispatch-verified.
- Public quote submission must not create a shipment or charge an account.
- Preserve Next.js App Router, existing design tokens, and public route APIs.
- Each behavior change has a test that failed before implementation.
- All mobile, accessibility, and SEO changes preserve keyboard and screen-reader operation.

## Review Focus

- Switching a route/corridor should not show stale API prices or stale prefill values. Test by changing origin, destination, and vehicle class in sequence.
- Unavailable or slow public rate API responses must show "Price on request" or "Custom quote," never `$0` or a stale estimate.
- Quote step navigation must preserve valid fields and not advance with invalid required fields.
- Static showcase data must never use live terms or update timestamps without a live source.
- Mobile sticky CTAs must not cover form controls or the final CTA.

---

### Task 1: Add Shared Landing Data and Truthful Fact Tests

**Files:**
- Create: `src/lib/landing-data.ts`
- Create: `src/lib/landing-data.test.ts`
- Modify: `src/components/landing/StatStrip.tsx`
- Modify: `src/components/landing/ShowcaseTabs.tsx`
- Modify: `src/components/landing/CorridorCompare.tsx`
- Modify: `src/components/sections/RoutesAnimatedSection.tsx`

**Interfaces:**
- Consumes: none.
- Produces:
  - `LANDING_CORRIDORS: readonly LandingCorridor[]`
  - `LANDING_DESTINATIONS: readonly LandingDestination[]`
  - `LANDING_STATS: readonly LandingStat[]`
  - `isLandingDataLive(source: LandingDataSource): boolean`

**Types:**
- `LandingDataSource = 'static' | 'api' | 'database'`
- `LandingCorridor` includes `id`, `name`, `transitRange`, `originPorts`, `bestFor`, `notes`, `source`.
- `LandingDestination` includes `province`, `primaryCorridor`, `cities`, `transitRange`.

- [ ] **Step 1: Write failing tests for truth labels and stable corridor lookup**

```ts
it('does not mark static corridor status as live');
it('returns the matching province recommendation');
it('does not expose an invented vehicle volume in landing stats');
```

- [ ] **Step 2: Run `npx tsx --test src/lib/landing-data.test.ts` and verify it fails**

- [ ] **Step 3: Implement the shared module and replace duplicate corridor/showcase data**

Use static source labels and no fake live updates. The stat strip should not claim `12K+` unless its source is verified and supplied in code/config.

- [ ] **Step 4: Run `npx tsx --test src/lib/landing-data.test.ts` and verify 3/3 pass**

- [ ] **Step 5: Commit**

```bash
git add src/lib/landing-data.ts src/lib/landing-data.test.ts src/components/landing/StatStrip.tsx src/components/landing/ShowcaseTabs.tsx src/components/landing/CorridorCompare.tsx src/components/sections/RoutesAnimatedSection.tsx
git commit -m "Add truthful landing data model"
```

### Task 2: Add Route Finder and Homepage Conversion Bridge

**Files:**
- Create: `src/components/landing/RouteFinderSection.tsx`
- Create: `src/components/landing/RouteFinderSection.test.ts`
- Create: `src/components/landing/ConversionBridge.tsx`
- Modify: `src/app/page.tsx`

**Interfaces:**
- Consumes: `LANDING_CORRIDORS`, `LANDING_DESTINATIONS`.
- Produces:
  - `RouteFinderSection`
  - `recommendLandingCorridor(destinationProvince, vehicleClass): LandingCorridorRecommendation`

- [ ] **Step 1: Write failing tests for destination-first recommendations and estimate handoff**

Test Kabul, Kandahar, Herat, and unknown province behavior. Unknown province must recommend dispatch review rather than a guessed corridor.

- [ ] **Step 2: Run `npx tsx --test src/components/landing/RouteFinderSection.test.ts` and verify it fails**

- [ ] **Step 3: Implement route finder and conversion bridge**

Place the conversion bridge immediately after the stat strip and route finder before the two-corridor comparison.

- [ ] **Step 4: Run the route finder test and verify it passes**

- [ ] **Step 5: Commit**

```bash
git add src/components/landing/RouteFinderSection.tsx src/components/landing/RouteFinderSection.test.ts src/components/landing/ConversionBridge.tsx src/app/page.tsx
git commit -m "Add route finder and conversion bridge"
```

### Task 3: Correct and Simplify the Public Rate Estimator

**Files:**
- Modify: `src/components/sections/PublicRateCalculatorSection.tsx`
- Create: `src/lib/public-rate-estimate.test.ts`
- Modify: `src/app/api/public/shipping-rate-estimate/route.ts`

**Interfaces:**
- Consumes: existing `/api/public/shipping-rate-estimate`.
- Produces: stale-safe estimate state.

- [ ] **Step 1: Write failing tests for API response states**

Cover available, unavailable, slow timeout, origin switch, destination switch, and vehicle multiplier changes.

- [ ] **Step 2: Run `npx tsx --test src/lib/public-rate-estimate.test.ts` and verify it fails**

- [ ] **Step 3: Implement stale-safe estimate derivation and clearer estimate/disclaimer copy**

Use a pure helper in `src/lib/public-rate-estimate.ts` for state derivation. Display no `$0` estimate, and clear custom-quote labels for Canada or unknown origin zones.

- [ ] **Step 4: Run the test and verify it passes**

- [ ] **Step 5: Commit**

```bash
git add src/components/sections/PublicRateCalculatorSection.tsx src/lib/public-rate-estimate.ts src/lib/public-rate-estimate.test.ts src/app/api/public/shipping-rate-estimate/route.ts
git commit -m "Make public lane estimates stale-safe"
```

### Task 4: Convert the Quote Form into a Three-Step Flow

**Files:**
- Modify: `src/components/sections/QuoteFormSection.tsx`
- Create: `src/lib/quote-form-schema.ts`
- Create: `src/lib/quote-form-schema.test.ts`

**Interfaces:**
- Consumes: existing `/api/quotes`.
- Produces: `quoteSchema` and a step schema:
  - step 1: vehicle year/make/model
  - step 2: origin/destination
  - step 3: name/email/phone/notes

- [ ] **Step 1: Write failing tests for step validation and preserved prefill**

Verify incomplete vehicle, origin, and contact states cannot advance and prefill values remain intact.

- [ ] **Step 2: Run `npx tsx --test src/lib/quote-form-schema.test.ts` and verify it fails**

- [ ] **Step 3: Implement the staged form and calculator prefill integration**

Keep Turnstile verification on final submit, retain the honeypot, and preserve submitted success behavior.

- [ ] **Step 4: Run the test and verify it passes**

- [ ] **Step 5: Commit**

```bash
git add src/components/sections/QuoteFormSection.tsx src/lib/quote-form-schema.ts src/lib/quote-form-schema.test.ts
git commit -m "Stage landing quote form"
```

### Task 5: Replace Static “Live” and “Trending” Panels

**Files:**
- Modify: `src/components/landing/ShowcaseTabs.tsx`
- Modify: `src/components/landing/LiveLaneSection.tsx`
- Modify: `src/components/landing/StatStrip.tsx`

- [ ] **Step 1: Write failing component tests for source labels and live-only copy**

Test that static cards do not contain "live," "today," "updated," or shipment statuses without `source: 'api' | 'database'`.

- [ ] **Step 2: Run the relevant component test and verify it fails**

- [ ] **Step 3: Implement static or sourced-only variants**

Remove invented trending lanes, progress bars, and arbitrary update timestamps. If no real lane data is available, show corridor and hub facts only.

- [ ] **Step 4: Run the relevant test and verify it passes**

- [ ] **Step 5: Commit**

```bash
git add src/components/landing/ShowcaseTabs.tsx src/components/landing/LiveLaneSection.tsx src/components/landing/StatStrip.tsx
git commit -m "Remove invented landing live data"
```

### Task 6: Add Credible Proof without Invented Testimonials

**Files:**
- Modify: `src/components/sections/home/TestimonialsSection.tsx`
- Create: `src/components/sections/home/CaseStudySection.tsx`
- Modify: `src/app/page.tsx`

- [ ] **Step 1: Write failing test/data validation for testimonial entries**

Require `sourceUrl`, `displayName`, `locationOrRole`, and `verified` to be true before rendering a testimonial.

- [ ] **Step 2: Run the test and verify it fails**

- [ ] **Step 3: Implement only verifiable entries or replace testimonials with process evidence**

Use signed, sourced reviews or business facts. Do not retain invented names such as Ahmed R. or Sarah Jenkins.

- [ ] **Step 4: Run the test and verify it passes**

- [ ] **Step 5: Commit**

```bash
git add src/components/sections/home/TestimonialsSection.tsx src/components/sections/home/CaseStudySection.tsx src/app/page.tsx
git commit -m "Add credible landing proof"
```

### Task 7: Improve Mobile Conversion and Sticky Behavior

**Files:**
- Modify: `src/components/landing/StickyCtaBar.tsx`
- Modify: `src/components/hero/CinematicHero.tsx`
- Modify: `src/app/page.tsx`

- [ ] **Step 1: Write failing tests for sticky-bar visibility and scroll bounds**

Test hero end, quote section proximity, overlap prevention, and one-primary-mobile-action behavior.

- [ ] **Step 2: Run the relevant test and verify it fails**

- [ ] **Step 3: Implement viewport-safe sticky behavior and shorter mobile hero pacing**

Retire the sticky bar when the quote form enters view and add bottom padding to final form/CTA regions.

- [ ] **Step 4: Run the test and verify it passes**

- [ ] **Step 5: Commit**

```bash
git add src/components/landing/StickyCtaBar.tsx src/components/hero/CinematicHero.tsx src/app/page.tsx
git commit -m "Improve mobile landing conversion"
```

### Task 8: Add Landing Analytics and Route Links

**Files:**
- Modify: `src/lib/analytics.ts`
- Modify: `src/components/landing/RouteFinderSection.tsx`
- Modify: `src/components/sections/PublicRateCalculatorSection.tsx`
- Modify: `src/components/sections/QuoteFormSection.tsx`
- Modify: `src/components/landing/StickyCtaBar.tsx`
- Modify: `src/components/landing/CtaBand.tsx`

- [ ] **Step 1: Write failing tests for event names and invalid analytics properties**

Define a single event map and ensure track calls never throw or send secrets.

- [ ] **Step 2: Run the analytics test and verify it fails**

- [ ] **Step 3: Implement funnel events**

Track route finder start/completion, estimator start/completion, quote step and completion, tracking search, and CTA surface clicks.

- [ ] **Step 4: Run analytics tests and verify they pass**

- [ ] **Step 5: Commit**

```bash
git add src/lib/analytics.ts src/components/landing/RouteFinderSection.tsx src/components/sections/PublicRateCalculatorSection.tsx src/components/sections/QuoteFormSection.tsx src/components/landing/StickyCtaBar.tsx src/components/landing/CtaBand.tsx
git commit -m "Add landing conversion analytics"
```

### Task 9: Improve SEO and Structured Data

**Files:**
- Modify: `src/app/page.tsx`
- Create: `src/lib/landing-structured-data.ts`
- Create: `src/lib/landing-structured-data.test.ts`
- Modify: existing province/corridor route pages only if already real and indexable

- [ ] **Step 1: Write failing tests for Organization, Service, BreadcrumbList, and FAQ output**

- [ ] **Step 2: Run `npx tsx --test src/lib/landing-structured-data.test.ts` and verify it fails**

- [ ] **Step 3: Implement structured data and route metadata**

Do not create placeholder province pages. Add no review aggregate or price claims unsupported by data.

- [ ] **Step 4: Run the test and verify it passes**

- [ ] **Step 5: Commit**

```bash
git add src/app/page.tsx src/lib/landing-structured-data.ts src/lib/landing-structured-data.test.ts
git commit -m "Improve landing structured data"
```

### Task 10: Final Landing Page Verification

**Files:**
- Modify only files listed in previous tasks.

- [ ] **Step 1: Run `npm test`**

Expected: 398 or more tests pass, with no failures.

- [ ] **Step 2: Run `npm run build`**

Expected: Next.js production build and TypeScript complete successfully.

- [ ] **Step 3: Run the relevant browser verification**

Start the app, verify desktop and mobile:
- hero to route finder
- route finder to estimator
- estimator unavailable/loading/available states
- quote form step validation
- sticky CTA overlap
- final CTA and FAQ

- [ ] **Step 4: Inspect the git diff and verify no unrelated files were included**

- [ ] **Step 5: Commit any final fixup with the precise feature scope**
