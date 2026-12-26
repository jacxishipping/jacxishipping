'use client';

import Link from 'next/link';
import { ArrowRight, Globe, ShieldCheck, Ship } from 'lucide-react';
import LandingAtmosphere from '@/components/landing/LandingAtmosphere';
import SpotlightCard from '@/components/landing/SpotlightCard';

const featureChips = [
  { number: '01', icon: Ship, label: 'Ocean freight', detail: 'Container & RoRo sailings' },
  { number: '02', icon: Globe, label: 'Two corridors', detail: 'Mersin, Turkey or UAE' },
  { number: '03', icon: ShieldCheck, label: 'Full customs', detail: 'End-to-end clearance' },
] as const;

export default function ServicesHeroSection() {
  return (
    <section className="relative overflow-hidden border-b border-[var(--border)] bg-[var(--background)] pt-28 pb-20 text-[var(--text-primary)] sm:pt-32 sm:pb-24">
      <LandingAtmosphere position="top-end" />

      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:gap-12">
          <div>
            <p className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--accent-gold-text)]">
              <span className="h-px w-6 shrink-0 bg-[var(--accent-gold)]" aria-hidden="true" />
              <span>Our services</span>
            </p>

            <h1 className="mt-4 text-4xl font-semibold leading-[1.04] tracking-[-0.035em] text-[var(--text-primary)] sm:text-5xl lg:text-[3.5rem]">
              Complete vehicle logistics from North America to Afghanistan.
            </h1>

            <p className="mt-5 max-w-xl text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
              Every capability needed to move your vehicle from the{' '}
              <span className="font-semibold text-[var(--text-primary)]">USA and Canada</span> to{' '}
              <span className="font-semibold text-[var(--text-primary)]">Afghanistan</span> — routed
              through <span className="font-semibold text-[var(--accent-gold-text)]">Mersin</span> or{' '}
              <span className="font-semibold text-[var(--accent-gold-text)]">UAE</span> — handled
              by one coordinated team.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/#quote"
                className="btn-gold-sheen group inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[var(--accent-gold)] px-6 text-sm font-semibold text-[var(--accent-gold-foreground)]"
              >
                <span>Get a shipping quote</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>

              <Link
                href="/tracking"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-[var(--border)] bg-[var(--panel)]/85 px-6 text-sm font-semibold text-[var(--text-primary)] backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-[rgba(var(--accent-gold-rgb),0.5)] hover:bg-[var(--panel)] active:scale-[0.98]"
              >
                <span>Track a shipment</span>
              </Link>
            </div>
          </div>

          <div className="grid gap-4">
            {featureChips.map((chip) => {
              const Icon = chip.icon;
              return (
                <SpotlightCard
                  key={chip.label}
                  className="card-interactive group flex items-center gap-4 rounded-3xl border border-[var(--border)] bg-[var(--panel)]/85 p-5 backdrop-blur-md"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--background)] text-[var(--accent-gold-text)] transition-all duration-300 group-hover:scale-110 group-hover:border-[rgba(var(--accent-gold-rgb),0.5)]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
                      {chip.label}
                    </h2>
                    <p className="mt-0.5 text-sm text-[var(--text-secondary)]">{chip.detail}</p>
                  </div>
                  <span className="font-mono text-[10px] font-semibold tracking-[0.2em] text-[var(--accent-gold-text)]">
                    {chip.number}
                  </span>
                </SpotlightCard>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
