'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import LandingAtmosphere from '@/components/landing/LandingAtmosphere';
import Reveal from '@/components/landing/Reveal';
import { LANDING_STATS } from '@/lib/landing-data';

const statLabelKeys = [
  'landing.stats.provinces',
  'landing.stats.corridors',
  'landing.stats.transitRange',
  'landing.stats.originCoverage',
] as const;

export default function StatStrip() {
  const { t } = useTranslation();

  return (
    <section
      aria-label="JACXI at a glance"
      className="relative overflow-hidden border-b border-[var(--border)] bg-[var(--background)] py-8 sm:py-10"
    >
      <LandingAtmosphere position="bottom-center" />
      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <ul className="grid grid-cols-2 overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--panel)]/80 backdrop-blur-md lg:grid-cols-4">
          {LANDING_STATS.map((stat, index) => {
            const displayValue =
              index === 3 ? t('landing.stats.originValue', stat.value) : stat.value;
            const displayLabel = t(statLabelKeys[index] ?? '', stat.label);

            return (
              <li
                key={stat.label}
                className={`border-[var(--border)] ${index % 2 === 1 ? 'border-s' : ''} ${
                  index > 1 ? 'border-t lg:border-t-0' : ''
                } ${index > 0 ? 'lg:border-s' : ''}`}
              >
                <Reveal delay={index * 70} className="h-full">
                  <Link
                    href={stat.href}
                    className="group flex h-full flex-col justify-between gap-4 px-5 py-6 transition-colors duration-300 hover:bg-[var(--panel)] sm:px-7 sm:py-7"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-semibold tracking-[0.2em] text-[var(--accent-gold-text)]">
                        0{index + 1}
                      </span>
                      <span
                        className="h-px w-5 bg-[var(--accent-gold)]/45 transition-all duration-300 group-hover:w-8 group-hover:bg-[var(--accent-gold)]"
                        aria-hidden="true"
                      />
                    </div>
                    <div>
                      <span className="block text-2xl font-semibold tracking-[-0.035em] text-[var(--text-primary)] tabular-nums transition-colors duration-300 group-hover:text-[var(--accent-gold-text)] sm:text-3xl">
                        {displayValue}
                      </span>
                      <span className="mt-1.5 flex items-center justify-between gap-2 text-xs font-medium text-[var(--text-secondary)]">
                        <span>{displayLabel}</span>
                        <span
                          className="text-[var(--accent-gold-text)] opacity-0 transition-opacity duration-300 group-hover:opacity-100 rtl:rotate-180"
                          aria-hidden="true"
                        >
                          →
                        </span>
                      </span>
                    </div>
                  </Link>
                </Reveal>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
