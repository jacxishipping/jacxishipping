# JACXI Landing Page Enhancements Design

## Intent and Why

Increase qualified quote requests and tracking use while making every homepage claim accurate and every conversion step easy on mobile. The landing page is for buyers deciding whether JACXI can collect a vehicle in North America, select a Mersin or UAE corridor, and deliver it to an Afghan province.

## Goals

- Make Mersin and UAE corridor decisions understandable before the quote form.
- Replace misleading live, volume, and operational claims with real data or clearly labeled static information.
- Put an estimator and route recommendation within the first conversion-focused portion of the page.
- Reduce quote-form abandonment with staged fields and preserving calculator selections.
- Add credible proof through sourced testimonials, case studies, or explicitly no invented results.
- Improve sticky and final CTAs, mobile pacing, and analytics.
- Add route and FAQ structured data without false organization or review claims.

## Non-goals

- No payment, account creation, or shipment creation occurs from public landing-page forms.
- No fabricated shipment counts, testimonial identities, sailing data, or live lane statuses.
- No new external service or paid dependency is required.
- No change to the dashboard or shipment workflow.

## Anti-goals

- Do not present static showcase data as live operational data.
- Do not mix estimate, firm quote, customs, or delivery fees without clear labels.
- Do not use more than one visually dominant CTA on a mobile viewport.
- Do not send a user past the hero with no visible quote or tracking action.

## Constraints

- Preserve the existing Next.js 16 App Router, React, Tailwind, GSAP, Lucide, Zod, and Vercel Analytics stack.
- Use existing public data sources and no user data as a fake fallback.
- Keep route and pricing copy honest: "estimate" for calculator output and "firm quote" only after dispatch response.
- Preserve accessibility with keyboard-operable tabs, form steps, landmarks, labels, and status announcements.
- Keep desktop and mobile visual hierarchies minimal and professional.
- Tests must run under `npm test`; production verification uses `npm run build`.

## Approaches

1. Incremental page-section edits in existing components.
   - Keeps current structure and code boundaries.
   - Can produce inconsistent data and still leave redundant sections.
2. Add a shared landing-page data model, route finder, and staged conversion flow, then simplify section order.
   - Prevents duplicate corridor and destination data.
   - Requires coordinated component updates but provides the clearest trust and conversion improvement.

The selected approach is **2**. A small shared data module will own corridor, province, timing, and CTA labels; static operational panels will stop implying live activity.

## Information Architecture

The homepage sequence becomes:

1. Cinematic hero with quote and track actions.
2. Stat strip with verifiable facts only.
3. Immediate quote/tracking chooser.
4. Route finder and Mersin/UAE comparison.
5. Live tracking capability.
6. Simplified services and five-step process.
7. Rate estimator.
8. Verified proof/case studies or a neutral results section.
9. FAQ.
10. Staged quote form and final CTA.

## Parts of the Design

- Shared landing data in `src/lib/landing-data.ts` defines origins, provinces, corridors, route timing ranges, and label helpers.
- `RouteFinderSection` receives origin and province selections, recommends Mersin or UAE with explanation, and deep-links the estimator.
- The estimator separates origin transport, ocean/export transit, and unknown customs/final-mile charges. Its UI must explicitly say "estimate."
- `QuoteFormSection` becomes a three-step form. The calculator can prefill only known values and never forces a vehicle or contact field the visitor has not supplied.
- Static route/showcase cards replace invented live volume with verified capacity, corridor, or schedule fields. Live terms appear only when backed by API data.
- Testimonial data is split into verified entries and an optional "Results" section. The implementation may omit testimonial cards rather than invent endorsements.
- Conversion analytics track route finder start/completion, estimator start/completion, quote form step changes and completion, tracking search start/result, and sticky/final/WhatsApp CTA clicks.
- SEO includes `Organization`, `Service`, `BreadcrumbList`, and route/FAQ schema where factual. Province and corridor pages are not fabricated if no destination content is available.

## Left to the Builder

- Final exact copy and spacing within the existing design system.
- Whether route recommendation is rule-based or uses the public rate API; it must remain deterministic and disclose the rule.
- Which testimonial entries can be sourced from verified business data; otherwise remove them.
- Which province/corridor routes exist as real indexable pages; no placeholder SEO pages.
