'use client';

import Link from 'next/link';
import { ArrowRight, Search } from 'lucide-react';
import Reveal from '@/components/landing/Reveal';
import SectionDecor from '@/components/landing/SectionDecor';
import SpotlightCard from '@/components/landing/SpotlightCard';

const pillars = [
  {
    number: '01',
    title: 'Route Planning',
    text: 'We recommend the right movement plan based on timing, destination province, customs profile, and vehicle class — Mersin or UAE.',
  },
  {
    number: '02',
    title: 'Documentation Control',
    text: 'We keep export titles, bills of lading, and customs packets aligned from pickup through release so shipments never stall at handoffs.',
  },
  {
    number: '03',
    title: 'Status Visibility',
    text: 'Customers follow every milestone from collection and ocean sailing to customs clearance and final provincial handover.',
  },
] as const;

export default function ServicesSupportSection() {
  return (
    <section className="relative overflow-hidden border-t border-[#24344F] bg-[#15243B] py-20 text-white sm:py-24">
      <SectionDecor variant="rings" className="-end-10 -top-20 h-80 w-80 text-[#D4AF37] opacity-20" />
      <SectionDecor variant="grid" className="-bottom-16 start-0 h-64 w-64 text-[#D4AF37] opacity-15" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_55%_at_75%_85%,rgba(255,176,103,0.16),transparent_65%)]" />

      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="max-w-2xl">
            <p className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#E2C265]">
              <span className="h-px w-6 shrink-0 bg-[#D4AF37]" aria-hidden="true" />
              <span>Operational support</span>
            </p>
            <h2 className="mt-4 text-3xl font-semibold leading-[1.06] tracking-[-0.035em] text-white sm:text-4xl lg:text-[2.75rem]">
              Built around the corridor, not generic freight.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-white/70 sm:text-base">
              Our service model covers export preparation in the USA and Canada, route coordination
              through Mersin or the UAE, and structured inland delivery inside Afghanistan.
            </p>
          </div>
        </Reveal>

        <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-3">
          {pillars.map((pillar, index) => (
            <Reveal key={pillar.title} delay={index * 80} className="h-full">
              <SpotlightCard className="card-interactive flex h-full flex-col rounded-3xl border border-white/15 bg-white/[0.04] p-6 backdrop-blur-md sm:p-7">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-[11px] font-semibold tracking-[0.2em] text-[#E2C265]">
                    {pillar.number}
                  </span>
                  <span className="h-px w-8 bg-[#D4AF37]/60" aria-hidden="true" />
                </div>
                <h3 className="mt-5 text-lg font-semibold tracking-tight text-white">
                  {pillar.title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-white/70">{pillar.text}</p>
              </SpotlightCard>
            </Reveal>
          ))}
        </div>

        <Reveal delay={120}>
          <div className="mt-12 flex flex-col items-start justify-between gap-6 border-t border-white/15 pt-10 sm:flex-row sm:items-center">
            <p className="max-w-lg text-sm leading-relaxed text-white/75 sm:text-base">
              Ready to move your vehicle? Share your route for a firm, itemized quote within one
              business day.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/#quote"
                className="btn-gold-sheen group inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#D4AF37] px-6 text-sm font-semibold text-[#15243B] hover:bg-[#E2C265]"
              >
                <span>Request a free quote</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
              <Link
                href="/tracking"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-white/25 px-6 text-sm font-semibold text-white transition-colors hover:border-white/60 hover:bg-white/5"
              >
                <Search className="h-4 w-4" aria-hidden="true" />
                <span>Track a shipment</span>
              </Link>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
