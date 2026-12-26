'use client';

import { useTranslation } from 'react-i18next';
import LandingAtmosphere from '@/components/landing/LandingAtmosphere';
import Reveal from '@/components/landing/Reveal';
import SectionHeading from '@/components/landing/SectionHeading';
import SpotlightCard from '@/components/landing/SpotlightCard';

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
      className="relative overflow-hidden border-b border-[var(--border)] bg-[var(--background)] py-20 sm:py-24 scroll-mt-16"
    >
      <LandingAtmosphere position="bottom-center" />
      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow={t('landing.process.eyebrow', 'How it works')}
          title={t('landing.process.title', 'Five steps from pickup to handover.')}
        />

        <ol className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
          {steps.map((step, index) => (
            <li key={step.number} className="h-full">
              <Reveal delay={index * 65} className="h-full">
                <SpotlightCard className="card-interactive group flex h-full flex-col rounded-3xl border border-[var(--border)] bg-[var(--panel)]/85 p-5 backdrop-blur-md">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex h-7 items-center rounded-full border border-[var(--border)] bg-[var(--background)] px-2.5 font-mono text-[10px] font-semibold tracking-[0.16em] text-[var(--accent-gold-text)] tabular-nums transition-all duration-300 group-hover:border-[rgba(var(--accent-gold-rgb),0.55)] group-hover:bg-[var(--accent-gold)] group-hover:text-[var(--accent-gold-foreground)]">
                      {step.number}
                    </span>
                    <span
                      className="h-px flex-1 bg-gradient-to-r from-[var(--accent-gold)]/45 to-transparent transition-all duration-300 group-hover:from-[var(--accent-gold)] rtl:bg-gradient-to-l"
                      aria-hidden="true"
                    />
                  </div>
                  <h3 className="mt-4 text-base font-semibold tracking-tight text-[var(--text-primary)]">
                    {t(`landing.process.steps.${step.id}.title`, step.titleFallback)}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                    {t(`landing.process.steps.${step.id}.description`, step.descriptionFallback)}
                  </p>
                  <p className="mt-auto border-t border-[var(--border)] pt-3.5 text-xs font-semibold text-[var(--accent-gold-text)]">
                    {t(`landing.process.steps.${step.id}.checkpoint`, step.checkpointFallback)}
                  </p>
                </SpotlightCard>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
