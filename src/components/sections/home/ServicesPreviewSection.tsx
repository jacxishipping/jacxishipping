'use client';

import Link from 'next/link';
import { ArrowRight, Car, ShieldCheck, Ship, Warehouse } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import LandingAtmosphere from '@/components/landing/LandingAtmosphere';
import Reveal from '@/components/landing/Reveal';
import SectionHeading from '@/components/landing/SectionHeading';
import SpotlightCard from '@/components/landing/SpotlightCard';

const services = [
  {
    key: 'sourcing',
    icon: Car,
    titleFallback: 'Vehicle sourcing & pickup',
    descriptionFallback:
      'Auction acquisition support, inland towing, and port intake from across the USA and Canada.',
  },
  {
    key: 'ocean',
    icon: Ship,
    titleFallback: 'Ocean freight & RoRo',
    descriptionFallback: 'Confirmed container space and scheduled sailings via Mersin or the UAE.',
  },
  {
    key: 'customs',
    icon: ShieldCheck,
    titleFallback: 'Customs clearance',
    descriptionFallback:
      'Export title verification, bill of lading preparation, and Afghanistan import clearance.',
  },
  {
    key: 'staging',
    icon: Warehouse,
    titleFallback: 'Secure port staging',
    descriptionFallback:
      'Protected yard inspection, photo documentation, and vehicle consolidation prior to loading.',
  },
] as const;

export default function ServicesPreviewSection() {
  const { t } = useTranslation();

  return (
    <section className="relative overflow-hidden border-b border-[var(--border)] bg-[var(--background)] py-20 sm:py-24">
      <LandingAtmosphere position="top-start" />
      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow={t('landing.servicesPreview.eyebrow', 'Capabilities')}
          title={t('landing.servicesPreview.title', 'End-to-end vehicle logistics.')}
          action={
            <Link
              href="/services"
              className="group inline-flex h-10 w-fit items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--panel)]/85 px-4 text-sm font-medium text-[var(--text-primary)] backdrop-blur-md transition-colors hover:border-[rgba(var(--accent-gold-rgb),0.5)] hover:text-[var(--accent-gold-text)]"
            >
              <span>{t('landing.servicesPreview.viewAll', 'View all services')}</span>
              <ArrowRight
                className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          }
        />

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {services.map((service, index) => {
            const Icon = service.icon;
            return (
              <Reveal key={service.key} delay={index * 70} className="h-full">
                <SpotlightCard className="card-interactive group flex h-full flex-col rounded-3xl border border-[var(--border)] bg-[var(--panel)]/85 p-6 backdrop-blur-md">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--background)] text-[var(--accent-gold-text)] transition-all duration-300 group-hover:scale-110 group-hover:-rotate-3 group-hover:border-[rgba(var(--accent-gold-rgb),0.5)]">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <span className="font-mono text-[10px] font-semibold tracking-[0.2em] text-[var(--text-secondary)] transition-colors group-hover:text-[var(--accent-gold-text)]">
                      0{index + 1}
                    </span>
                  </div>
                  <h3 className="mt-6 text-base font-semibold tracking-tight text-[var(--text-primary)]">
                    {t(`landing.servicesPreview.items.${service.key}.title`, service.titleFallback)}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                    {t(
                      `landing.servicesPreview.items.${service.key}.description`,
                      service.descriptionFallback,
                    )}
                  </p>
                </SpotlightCard>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
