'use client';

import Link from 'next/link';
import { ArrowRight, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import SectionDecor from '@/components/landing/SectionDecor';

export default function CtaBand() {
  const { t } = useTranslation();

  return (
    <section className="relative overflow-hidden border-t border-[#24344F] bg-[#15243B]">
      <SectionDecor variant="rings" className="-end-10 -top-20 h-80 w-80 text-[#D4AF37] opacity-25" />
      <SectionDecor variant="grid" className="-bottom-16 start-0 h-64 w-64 text-[#D4AF37] opacity-20" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_55%_at_75%_85%,rgba(255,176,103,0.18),transparent_65%)]" />
      <div className="relative z-10 mx-auto flex max-w-6xl flex-col gap-8 px-4 py-16 sm:px-6 sm:py-20 lg:flex-row lg:items-end lg:justify-between lg:px-8">
        <div className="max-w-2xl">
          <p className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#E2C265]">
            <span className="h-px w-6 shrink-0 bg-[#D4AF37]" aria-hidden="true" />
            <span>{t('landing.ctaBand.eyebrow', 'Ready when you are')}</span>
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-[-0.035em] text-white sm:text-4xl lg:text-[2.75rem] lg:leading-[1.05]">
            {t('landing.ctaBand.title', 'Ship your next vehicle with a team that answers.')}
          </h2>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-white/70">
            {t(
              'landing.ctaBand.body',
              'Firm lane pricing, export paperwork, customs clearance, and delivery across all 34 provinces of Afghanistan.',
            )}
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Link
            href="/#quote"
            className="group inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#D4AF37] px-6 text-sm font-semibold text-[#15243B] transition-colors duration-300 hover:bg-[#E2C265] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E2C265] focus-visible:ring-offset-2 focus-visible:ring-offset-[#15243B]"
          >
            <span>{t('landing.ctaBand.quote', 'Get a free quote')}</span>
            <ArrowRight
              className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
          <Link
            href="/tracking"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-white/25 px-6 text-sm font-semibold text-white transition-colors duration-300 hover:border-white/60 hover:bg-white/5 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E2C265]"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            <span>{t('landing.ctaBand.track', 'Track a shipment')}</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
