'use client';

import { Anchor, CheckCircle2, FileText, PackageCheck, Route } from 'lucide-react';
import LandingAtmosphere from '@/components/landing/LandingAtmosphere';
import Reveal from '@/components/landing/Reveal';
import SectionHeading from '@/components/landing/SectionHeading';
import SpotlightCard from '@/components/landing/SpotlightCard';

const steps = [
  {
    number: '01',
    location: 'USA / Canada',
    title: 'Request a Quote',
    description:
      'Share pickup city, vehicle details, auction info, condition, and destination province for firm corridor pricing.',
    checkpoint: 'Pickup city + province',
    icon: FileText,
  },
  {
    number: '02',
    location: 'Origin pickup',
    title: 'Vehicle Pickup',
    description:
      'Vehicle is collected across the USA or Canada, photographed, inspected, and cleared for export documentation.',
    checkpoint: 'VIN, title, condition',
    icon: PackageCheck,
  },
  {
    number: '03',
    location: 'Export port',
    title: 'Container Loading',
    description:
      'Export port handoff, secured container loading, and bill of lading issuance before vessel departure.',
    checkpoint: 'Container + BOL',
    icon: Anchor,
  },
  {
    number: '04',
    location: 'Route choice',
    title: 'Mersin or UAE Route',
    description:
      'Routed via Mersin, Turkey or Jebel Ali, UAE based on sailing schedule, lane cost, and destination province.',
    checkpoint: 'Selected corridor',
    icon: Route,
  },
  {
    number: '05',
    location: 'Afghanistan',
    title: 'Customs & Delivery',
    description:
      'Import customs coordination and onward handover to Herat, Kabul, Kandahar, Mazar-i-Sharif, and all 34 provinces.',
    checkpoint: 'Customs + final mile',
    icon: CheckCircle2,
  },
] as const;

export default function ServicesProcessSection() {
  return (
    <section className="relative overflow-hidden border-b border-[var(--border)] bg-[var(--background)] py-20 sm:py-24">
      <LandingAtmosphere position="bottom-center" />

      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <SectionHeading
            eyebrow="The process"
            title="Five milestones from pickup to handover."
            description="Every handoff has a documented checkpoint so you know where your vehicle stands at each stage."
          />
        </Reveal>

        <ol className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
          {steps.map((step, index) => {
            const Icon = step.icon;
            return (
              <li key={step.number} className="h-full">
                <Reveal delay={index * 65} className="h-full">
                  <SpotlightCard className="card-interactive group flex h-full flex-col rounded-3xl border border-[var(--border)] bg-[var(--panel)]/85 p-5 backdrop-blur-md">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex h-7 items-center rounded-full border border-[var(--border)] bg-[var(--background)] px-2.5 font-mono text-[10px] font-semibold tracking-[0.16em] text-[var(--accent-gold-text)] tabular-nums transition-all duration-300 group-hover:border-[rgba(var(--accent-gold-rgb),0.55)] group-hover:bg-[var(--accent-gold)] group-hover:text-[var(--accent-gold-foreground)]">
                        {step.number}
                      </span>
                      <div className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--background)] text-[var(--accent-gold-text)] transition-transform duration-300 group-hover:scale-110">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </div>
                    </div>

                    <span className="mt-4 inline-flex w-fit rounded-full border border-[var(--border)] bg-[var(--background)]/80 px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                      {step.location}
                    </span>

                    <h3 className="mt-3 text-base font-semibold tracking-tight text-[var(--text-primary)]">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                      {step.description}
                    </p>

                    <div className="mt-auto border-t border-[var(--border)] pt-3.5">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--text-secondary)]">
                        Checkpoint
                      </p>
                      <p className="mt-0.5 text-xs font-semibold text-[var(--accent-gold-text)]">
                        {step.checkpoint}
                      </p>
                    </div>
                  </SpotlightCard>
                </Reveal>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
