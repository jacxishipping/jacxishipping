'use client';

import Link from 'next/link';
import { ArrowRight, Bell, MapPin, Receipt } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import SectionDecor from '@/components/landing/SectionDecor';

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
      className="relative overflow-hidden border-t border-[var(--border)] bg-[var(--background)] py-20 sm:py-24 scroll-mt-16"
    >
      <div id="about-us" className="absolute -top-16" aria-hidden="true" />
      <SectionDecor variant="rings" className="-end-10 top-2 h-64 w-64 opacity-30" />

      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.1fr] lg:items-start">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--accent-gold-text)]">
              {t('landing.aboutPortal.eyebrow', 'About JACXI & Portal')}
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-0.025em] text-[var(--text-primary)] sm:text-4xl">
              {t(
                'landing.aboutPortal.title',
                'Dedicated to North America–Afghanistan vehicle shipping.',
              )}
            </h2>
            <p className="mt-4 text-base leading-relaxed text-[var(--text-secondary)]">
              {t(
                'landing.aboutPortal.body',
                'JACXI Shipping focuses on North America to Afghanistan vehicle logistics. Every shipment is backed by documented intake, direct corridor coordination, itemized dispatch quotes, and a web customer portal — no separate app required.',
              )}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-4">
              <Link
                href="/auth/signin"
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--panel)] px-5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--text-primary)]/30 hover:bg-[var(--background)]"
              >
                <span>{t('landing.aboutPortal.openPortal', 'Open customer portal')}</span>
                <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
              </Link>
              <Link
                href="/tracking"
                className="inline-flex h-11 items-center px-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
              >
                {t('landing.aboutPortal.publicLookup', 'Public container lookup')}
              </Link>
            </div>
          </div>

          <div className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--panel)]">
            {portalHighlights.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.key} className="flex items-start gap-4 p-5 sm:p-6">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--background)] text-[var(--text-primary)]">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-[var(--text-primary)]">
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
          </div>
        </div>
      </div>
    </section>
  );
}
