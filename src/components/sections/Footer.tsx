'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { SiteMark } from '@/components/brand/SiteLogo';

const footerNavigation = {
  solutions: [
    { key: 'services', fallback: 'All shipping services', href: '/services' },
    { key: 'routes', fallback: 'Shipping corridors', href: '/#route' },
    { key: 'estimator', fallback: 'Rate estimator', href: '/#calculator' },
    { key: 'tracking', fallback: 'Container tracking', href: '/tracking' },
  ],
  support: [
    { key: 'faq', fallback: 'FAQ', href: '/#faq' },
    { key: 'contact', fallback: 'Contact us', href: '/#contact' },
    { key: 'quote', fallback: 'Get a quote', href: '/#quote' },
    { key: 'portal', fallback: 'Customer portal', href: '/auth/signin' },
  ],
  company: [
    { key: 'about', fallback: 'About JACXI', href: '/#about' },
    { key: 'process', fallback: 'How it works', href: '/#process' },
    { key: 'privacy', fallback: 'Privacy policy', href: '/legal/app-privacy-policy' },
  ],
} as const;

export default function Footer() {
  const { t } = useTranslation();

  return (
    <footer
      className="relative overflow-hidden border-t border-[var(--border)] bg-[var(--background)] text-[var(--text-primary)]"
      aria-labelledby="footer-heading"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[rgba(var(--accent-gold-rgb),0.45)] to-transparent"
      />
      <h2 id="footer-heading" className="sr-only">Footer</h2>

      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid gap-10 lg:grid-cols-[1.25fr_2fr] lg:gap-12">
          <div className="space-y-4">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <SiteMark size={28} className="h-7 w-7 shrink-0" />
              <span className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
                {t('footer.company', 'JACXI Shipping')}
              </span>
            </Link>
            <p className="max-w-xs text-sm leading-relaxed text-[var(--text-secondary)]">
              {t(
                'landing.footer.tagline',
                'Vehicle logistics from the USA and Canada to Afghanistan via Mersin and UAE corridors.',
              )}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                {t('landing.footer.solutions', 'Solutions')}
              </h3>
              <ul role="list" className="mt-4 space-y-2.5">
                {footerNavigation.solutions.map((item) => (
                  <li key={item.key}>
                    <Link
                      href={item.href}
                      className="inline-flex min-h-[28px] items-center text-sm text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
                    >
                      {t(`landing.footer.links.${item.key}`, item.fallback)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                {t('landing.footer.support', 'Support')}
              </h3>
              <ul role="list" className="mt-4 space-y-2.5">
                {footerNavigation.support.map((item) => (
                  <li key={item.key}>
                    <Link
                      href={item.href}
                      className="inline-flex min-h-[28px] items-center text-sm text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
                    >
                      {t(`landing.footer.links.${item.key}`, item.fallback)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                {t('landing.footer.company', 'Company')}
              </h3>
              <ul role="list" className="mt-4 space-y-2.5">
                {footerNavigation.company.map((item) => (
                  <li key={item.key}>
                    <Link
                      href={item.href}
                      className="inline-flex min-h-[28px] items-center text-sm text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
                    >
                      {t(`landing.footer.links.${item.key}`, item.fallback)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-[var(--border)] pt-6 text-xs text-[var(--text-secondary)] sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()} {t('footer.company', 'JACXI Shipping')}.{' '}
            {t('landing.footer.rights', 'All rights reserved.')}
          </p>
          <p>
            {t(
              'landing.footer.operations',
              'Herat Customs Department · USA & Canada Export Operations',
            )}
          </p>
        </div>
      </div>
    </footer>
  );
}
