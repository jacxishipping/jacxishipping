'use client';

import Link from 'next/link';
import { ArrowRight, Bell, MapPin, Receipt } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import LandingAtmosphere from '@/components/landing/LandingAtmosphere';
import Reveal from '@/components/landing/Reveal';
import SectionHeading from '@/components/landing/SectionHeading';
import SpotlightCard from '@/components/landing/SpotlightCard';

const portalHighlights = [
  {
    key: 'tracking',
    icon: MapPin,
    titleFallback: 'Milestone tracking & lookup',
    descriptionFallback:
      'Follow container milestones across pickup, port loading, transit, customs, and handover — in your portal or via public lookup.',
  },
  {
    key: 'documents',
    icon: Receipt,
    titleFallback: 'Invoices, photos & documents',
    descriptionFallback:
      'Review bills of lading, origin inspection photos, itemized balances, and payment receipts in one browser portal.',
  },
  {
    key: 'alerts',
    icon: Bell,
    titleFallback: 'Milestone notifications',
    descriptionFallback:
      'Automatic status alerts when container handoffs, customs clearances, or deliveries post.',
  },
] as const;

export default function AboutMiniSection() {
  const { t } = useTranslation();

  return (
    <section
      id="about"
      className="relative overflow-hidden border-b border-[var(--border)] bg-[var(--background)] py-20 sm:py-24 scroll-mt-16"
    >
      <div id="about-us" className="absolute -top-16" aria-hidden="true" />
      <LandingAtmosphere position="center-end" />

      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.1fr] lg:items-start">
          <Reveal>
            <div>
            <SectionHeading
              eyebrow={t('landing.aboutPortal.eyebrow', 'About JACXI & Portal')}
              title={t(
                'landing.aboutPortal.title',
                'Dedicated to North America–Afghanistan vehicle shipping.',
              )}
              description={t(
                'landing.aboutPortal.body',
                'JACXI Shipping focuses on North America to Afghanistan vehicle logistics. Every shipment is backed by documented intake, direct corridor coordination, itemized dispatch quotes, and a web customer portal — no separate app required.',
              )}
            />

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/auth/signin"
                className="btn-gold-sheen group inline-flex h-11 items-center gap-2 rounded-full bg-[var(--accent-gold)] px-6 text-sm font-semibold text-[var(--accent-gold-foreground)]"
              >
                <span>{t('landing.aboutPortal.openPortal', 'Open customer portal')}</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
              <Link
                href="/tracking"
                className="inline-flex h-11 items-center rounded-full border border-[var(--border)] bg-[var(--panel)]/85 px-5 text-sm font-semibold text-[var(--text-primary)] backdrop-blur-md transition-all duration-200 hover:border-[rgba(var(--accent-gold-rgb),0.5)] hover:bg-[var(--panel)] active:scale-[0.98]"
              >
                {t('landing.aboutPortal.publicLookup', 'Public container lookup')}
              </Link>
            </div>
          </div>
          </Reveal>

          <Reveal delay={100}>
          <SpotlightCard className="divide-y divide-[var(--border)] rounded-3xl border border-[var(--border)] bg-[var(--panel)]/85 backdrop-blur-md">
            {portalHighlights.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.key}
                  className="group flex items-start gap-4 p-5 transition-colors duration-200 hover:bg-[var(--panel)] sm:p-6"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--background)] text-[var(--accent-gold-text)] transition-all duration-300 group-hover:scale-110 group-hover:border-[rgba(var(--accent-gold-rgb),0.5)]">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
                      {t(`landing.aboutPortal.highlights.${item.key}.title`, item.titleFallback)}
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                      {t(
                        `landing.aboutPortal.highlights.${item.key}.description`,
                        item.descriptionFallback,
                      )}
                    </p>
                  </div>
                </div>
              );
            })}
          </SpotlightCard>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
