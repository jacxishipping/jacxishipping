# Task 1 Report: Landing Page Shared Static Data

## Status

Completed on branch `feature/landing-page-enhancements`.

## Implemented

- Added `LandingDataSource`, `LandingCorridor`, `LandingDestination`, and `LandingStat` definitions.
- Added static `LANDING_CORRIDORS`, `LANDING_DESTINATIONS`, and `LANDING_STATS` exports.
- Added `isLandingDataLive(source)` and conservative province lookup through `getLandingDestinationByProvince`.
- Replaced corridor, destination, and stat duplicates in the four requested components.
- Removed the unverified 12K+ vehicle claim.
- Removed ShowcaseTabs invented live/trending labels, progress bars, statuses, and update timestamps.

## Test Summary

- Red: `npx tsx --test src/lib/landing-data.test.ts` failed because `src/lib/landing-data.ts` did not exist.
- Green: `npx tsx --test src/lib/landing-data.test.ts` passed 4/4 tests.
- Full: `npm test` passed 393/402 tests. Nine failures were in `src/lib/ai/admin-copilot.test.ts` and failed because `DATABASE_URL` is not set.
- VS Code diagnostics reported no errors in the six Task 1 source/test files.

## Concerns

- The full suite still has nine environment-dependent failures unrelated to Task 1 because Prisma cannot initialize without `DATABASE_URL`.
- Static province and corridor assignments are conservative presentation data, not live or guaranteed route data.

## Review Fixes

### Changed Files

- `src/lib/landing-data.ts`
- `src/lib/landing-data.test.ts`
- `src/components/landing/ShowcaseTabs.tsx`
- `src/components/landing/CorridorCompare.tsx`
- `src/components/sections/RoutesAnimatedSection.tsx`

### Fixes

- Added explicit `Typical` wording to corridor route badges and destination-card transit estimates.
- Added a pure `getInventedLandingCopyTerms` guard for the reviewed live-only terms, and replaced two static-service uses of those terms with neutral wording.
- Switched province normalization to locale-independent `toLowerCase()`.
- Strengthened tests for case/whitespace lookup, locale independence, the complete 34-province set, corridor/transit consistency, nonempty cities, static copy, and invented-copy rejection.

### Test Evidence

- Red: `npx tsx --test src/lib/landing-data.test.ts` — 5 passed, 3 failed as expected for locale-sensitive normalization and the missing copy guard.
- Green: `npx tsx --test src/lib/landing-data.test.ts` — 8/8 passed.
- Full, with `DATABASE_URL` loaded from `.env`: `npm test` — 406/406 passed, 0 failed.
- Lint: `npx eslint src/lib/landing-data.ts src/lib/landing-data.test.ts src/components/landing/StatStrip.tsx src/components/landing/ShowcaseTabs.tsx src/components/landing/CorridorCompare.tsx src/components/sections/RoutesAnimatedSection.tsx` — passed with no output.

### Follow-up Concerns

- Static province and corridor assignments remain planning data, not live or guaranteed route data.

### Task 1 Review Finding 3 Fix Evidence

- Change: Added `getInventedLandingStatIssues` and strengthened the stat test to verify safe current stats return `[]` and reject a hypothetical `99K+` / `Vehicles shipped` count. The guard now recognizes both `vehicles shipped` and `shipments completed` labels with compact counts such as `99K+` or trailing-plus count values.
- Red command: `npx tsx --test src/lib/landing-data.test.ts`
- Red output: 8 passed, 1 failed; `getInventedLandingStatIssues is not a function`.
- Green command: `npx tsx --test src/lib/landing-data.test.ts`
- Green output: 9 tests, 9 passed, 0 failed.
- Lint command: `npx eslint src/lib/landing-data.ts src/lib/landing-data.test.ts`
- Lint output: passed with no output.

### Task 1 Review Finding 3 Round 3 Fix Evidence

- Change: Replaced pattern-based vehicle-volume detection with an exact entry allowlist containing only the four approved landing stats.
- Tests: Added canonical-data acceptance and rejection coverage for `99K+ / Vehicles shipped`, `99 / Vehicles delivered`, and `99 / Cars shipped`.
- Red command: `npx tsx --test src/lib/landing-data.test.ts`
- Red output: 10 tests, 9 passed, 1 failed because only the `99K+ / Vehicles shipped` pattern was rejected.
- Green command: `npx tsx --test src/lib/landing-data.test.ts`
- Green output: 10 tests, 10 passed, 0 failed.
- Lint command: `npx eslint src/lib/landing-data.ts src/lib/landing-data.test.ts`
- Lint output: passed with no output.
