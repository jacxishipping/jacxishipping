'use client';

import LandingAtmosphere from '@/components/landing/LandingAtmosphere';
import Reveal from '@/components/landing/Reveal';
import SectionHeading from '@/components/landing/SectionHeading';

const provinces = [
  'Herat',
  'Kabul',
  'Kandahar',
  'Mazar-i-Sharif',
  'Jalalabad',
  'Kunduz',
  'Ghazni',
  'Balkh',
  'Nimruz',
  'Khost',
] as const;

export default function ProvinceCoverageSection() {
  return (
    <section className="relative overflow-hidden border-b border-[var(--border)] bg-[var(--background)] py-16 sm:py-20">
      <LandingAtmosphere position="center-end" />

      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <SectionHeading
            eyebrow="Nationwide reach"
            title="Serving all major hubs across 34 provinces."
            description="Primary clearance through Islam Qala and Herat with onward delivery coordinated across Afghanistan."
          />
        </Reveal>

        <Reveal delay={90}>
          <div className="mt-8 flex flex-wrap items-center gap-2.5">
            {provinces.map((prov) => (
              <span
                key={prov}
                className="rounded-full border border-[var(--border)] bg-[var(--panel)]/85 px-4 py-2 text-sm font-medium text-[var(--text-primary)] backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-[rgba(var(--accent-gold-rgb),0.5)] hover:text-[var(--accent-gold-text)]"
              >
                {prov}
              </span>
            ))}
            <span className="rounded-full border border-[rgba(var(--accent-gold-rgb),0.45)] bg-[rgba(var(--accent-gold-rgb),0.12)] px-4 py-2 text-sm font-semibold text-[var(--accent-gold-text)]">
              + all 34 Afghan provinces
            </span>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
