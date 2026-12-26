'use client';

import { useTranslation } from 'react-i18next';
import SectionDecor from '@/components/landing/SectionDecor';

const steps = [
  {
    id: '1',
    number: '01',
    titleFallback: 'Lane quote',
    descriptionFallback:
      'Share pickup city, vehicle details, and destination province for firm corridor pricing.',
    checkpointFallback: 'Confirmed lane rate',
  },
  {
    id: '2',
    number: '02',
    titleFallback: 'Pickup & title check',
    descriptionFallback:
      'Vehicle is collected, photographed, inspected, and cleared for export documentation.',
    checkpointFallback: 'VIN & title verified',
  },
  {
    id: '3',
    number: '03',
    titleFallback: 'Container loading',
    descriptionFallback: 'Export port handoff, container loading, and bill of lading issuance.',
    checkpointFallback: 'Container & BOL',
  },
  {
    id: '4',
    number: '04',
    titleFallback: 'Corridor transit',
    descriptionFallback: 'Ocean and overland movement routed via Mersin (Turkey) or UAE.',
    checkpointFallback: 'Milestone updates',
  },
  {
    id: '5',
    number: '05',
    titleFallback: 'Customs & delivery',
    descriptionFallback:
      'Import clearance in Afghanistan and final handover in Herat or your province.',
    checkpointFallback: 'Final-mile release',
  },
] as const;

export default function ProcessSection() {
  const { t } = useTranslation();

  return (
    <section
      id="process"
      className="relative overflow-hidden border-t border-[var(--border)] bg-[var(--background)] py-20 sm:py-24 scroll-mt-16"
    >
      <SectionDecor variant="contour" className="-end-10 top-6 h-64 w-64 opacity-35" />
      <SectionDecor variant="arc" className="bottom-0 start-0 h-56 w-56 opacity-30" />
      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--accent-gold-text)]">
            {t('landing.process.eyebrow', 'How it works')}
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-[-0.025em] text-[var(--text-primary)] sm:text-4xl">
            {t('landing.process.title', 'Five steps from pickup to handover.')}
          </h2>
        </div>

        <ol className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-5">
          {steps.map((step) => (
            <li
              key={step.number}
              className="flex flex-col rounded-xl border border-[var(--border)] bg-[var(--panel)] p-5"
            >
              <span className="text-xs font-semibold tracking-wider text-[var(--accent-gold-text)] tabular-nums">
                {step.number}
              </span>
              <h3 className="mt-3 text-base font-semibold text-[var(--text-primary)]">
                {t(`landing.process.steps.${step.id}.title`, step.titleFallback)}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                {t(`landing.process.steps.${step.id}.description`, step.descriptionFallback)}
              </p>
              <p className="mt-auto border-t border-[var(--border)] pt-3 text-xs font-medium text-[var(--text-primary)]">
                {t(`landing.process.steps.${step.id}.checkpoint`, step.checkpointFallback)}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
