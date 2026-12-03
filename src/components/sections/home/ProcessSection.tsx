import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';

const steps = [
  {
    number: '01',
    title: 'Lane quote',
    description: 'Share pickup city, vehicle details, and destination province for firm corridor pricing.',
    checkpoint: 'Confirmed lane rate',
  },
  {
    number: '02',
    title: 'Pickup & title check',
    description: 'Vehicle is collected, photographed, inspected, and cleared for export documentation.',
    checkpoint: 'VIN & title verified',
  },
  {
    number: '03',
    title: 'Container loading',
    description: 'Export port handoff, container loading, and bill of lading issuance.',
    checkpoint: 'Container & BOL',
  },
  {
    number: '04',
    title: 'Corridor transit',
    description: 'Ocean and overland movement routed via Mersin (Turkey) or UAE.',
    checkpoint: 'Live milestone updates',
  },
  {
    number: '05',
    title: 'Customs & delivery',
    description: 'Import clearance in Afghanistan and final handover in Herat or your province.',
    checkpoint: 'Final-mile release',
  },
];

export default function ProcessSection() {
  return (
    <section
      id="process"
      data-no-reveal
      className="bg-[#FBF7EA] py-24 sm:py-28 scroll-mt-16"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#6B5C17]">
              How it works
            </p>
            <h2 className="mt-3 text-balance text-3xl font-semibold tracking-[-0.025em] text-[#1C1C1E] sm:text-4xl">
              Five steps from pickup to handover.
            </h2>
            <p className="mt-4 max-w-md text-base leading-relaxed text-[#5F6368]">
              Every shipment moves through the same checkpoints, with documentation and milestone
              updates at each handoff.
            </p>

            <Link
              href="/#calculator"
              className="mt-6 inline-flex min-h-[32px] items-center gap-1.5 text-sm font-medium text-[#1C1C1E] transition-colors hover:text-[#6B5C17]"
            >
              Estimate your lane rate
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <ol className="relative">
            {steps.map((step, index) => (
              <li
                key={step.number}
                className={`relative flex gap-5 ${index === steps.length - 1 ? '' : 'pb-8'}`}
              >
                {index < steps.length - 1 ? (
                  <span
                    className="absolute left-[19px] top-10 h-[calc(100%-2.5rem)] w-px bg-[#D4AF37]/30"
                    aria-hidden="true"
                  />
                ) : null}

                <span
                  className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[11px] font-semibold tabular-nums text-[#6B5C17]"
                  aria-hidden="true"
                >
                  {step.number}
                </span>

                <div className="pt-1">
                  <h3 className="text-base font-semibold text-[#1C1C1E]">{step.title}</h3>
                  <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-[#5F6368]">
                    {step.description}
                  </p>
                  <p className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-medium text-[#1C1C1E]">
                    <Check className="h-3 w-3 text-[#6B5C17]" aria-hidden="true" />
                    {step.checkpoint}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
