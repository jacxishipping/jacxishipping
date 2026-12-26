'use client';

import Link from 'next/link';
import { ArrowRight, Car, ShieldCheck, Ship, Warehouse } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import SectionDecor from '@/components/landing/SectionDecor';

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
    <section className="relative overflow-hidden border-t border-[var(--border)] bg-[var(--panel)] py-20 sm:py-24">
      <SectionDecor variant="grid" className="end-0 top-0 h-56 w-56 opacity-30" />
      <SectionDecor variant="plus" className="bottom-6 start-0 h-24 w-56 opacity-25" />
      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--accent-gold-text)]">
              {t('landing.servicesPreview.eyebrow', 'Capabilities')}
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-0.025em] text-[var(--text-primary)] sm:text-4xl">
              {t('landing.servicesPreview.title', 'End-to-end vehicle logistics.')}
            </h2>
          </div>

          <Link
            href="/services"
            className="inline-flex min-h-6 w-fit items-center gap-1.5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:text-[var(--accent-gold-text)]"
          >
            <span>{t('landing.servicesPreview.viewAll', 'View all services')}</span>
            <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {services.map((service) => {
            const Icon = service.icon;
            return (
              <div
                key={service.key}
                className="flex flex-col rounded-xl border border-[var(--border)] bg-[var(--background)]/60 p-6 transition-colors hover:border-[#D4AF37]/60 hover:bg-[var(--panel)]"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--panel)] text-[var(--text-primary)]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-5 text-base font-semibold text-[var(--text-primary)]">
                  {t(`landing.servicesPreview.items.${service.key}.title`, service.titleFallback)}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {t(
                    `landing.servicesPreview.items.${service.key}.description`,
                    service.descriptionFallback,
                  )}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
