'use client';

import Link from 'next/link';
import { Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import SectionDecor from '@/components/landing/SectionDecor';
import { usePublicSession } from '@/hooks/usePublicSession';

interface ContactSectionProps {
  isAuthenticated?: boolean;
}

const PUBLIC_WHATSAPP_DIGITS =
  (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '93704117413').replace(/[^\d]/g, '') || '93704117413';

const contactNumbers = [
  { href: 'tel:+19252008927', label: '+1 (925) 200-8927' },
  { href: 'tel:+93704117413', label: '+93 704 117 413' },
];

export default function ContactSection({ isAuthenticated: isAuthenticatedProp }: ContactSectionProps) {
  const { t } = useTranslation();
  const isAuthenticated = usePublicSession(isAuthenticatedProp);

  return (
    <section
      id="contact"
      className="relative overflow-hidden border-t border-[var(--border)] bg-[var(--background)] py-16 sm:py-20 scroll-mt-16"
    >
      <div id="contact-us" className="absolute -top-16" aria-hidden="true" />
      <SectionDecor variant="arc" className="-end-14 bottom-0 h-72 w-72 opacity-30" />

      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--accent-gold-text)]">
              {t('landing.contact.eyebrow', 'Direct contact')}
            </p>
            <h2 className="mt-3 text-2xl font-semibold tracking-[-0.025em] text-[var(--text-primary)] sm:text-3xl">
              {t('landing.contact.title', 'Speak with a shipping coordinator.')}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href={`https://wa.me/${PUBLIC_WHATSAPP_DIGITS}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--panel)] px-4 text-sm font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--text-primary)]/30"
            >
              <MessageCircle className="h-4 w-4 text-[var(--success-dark)]" aria-hidden="true" />
              <span>{t('landing.contact.whatsapp', 'Chat on WhatsApp')}</span>
            </a>

            <Link
              href={isAuthenticated ? '/dashboard' : '/auth/signin'}
              className="inline-flex h-11 items-center rounded-lg bg-[var(--text-primary)] px-5 text-sm font-medium text-[var(--panel)] transition-opacity hover:opacity-90"
            >
              {isAuthenticated
                ? t('landing.contact.openDashboard', 'Open dashboard')
                : t('landing.contact.customerPortal', 'Customer portal')}
            </Link>
          </div>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--panel)] p-5">
            <div className="flex items-center gap-2.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              <Phone className="h-4 w-4 text-[var(--accent-gold-text)]" aria-hidden="true" />
              <span>{t('landing.contact.phone', 'Phone')}</span>
            </div>
            <div className="mt-3 space-y-1">
              {contactNumbers.map((number) => (
                <a
                  key={number.href}
                  href={number.href}
                  dir="ltr"
                  className="block py-1 text-start text-sm font-medium text-[var(--text-primary)] transition-colors hover:text-[var(--accent-gold-text)]"
                >
                  {number.label}
                </a>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--panel)] p-5">
            <div className="flex items-center gap-2.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              <Mail className="h-4 w-4 text-[var(--accent-gold-text)]" aria-hidden="true" />
              <span>{t('landing.contact.email', 'Email')}</span>
            </div>
            <a
              href="mailto:info@jacxi.com"
              dir="ltr"
              className="mt-2 block py-1 text-start text-sm font-medium text-[var(--text-primary)] transition-colors hover:text-[var(--accent-gold-text)]"
            >
              info@jacxi.com
            </a>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {t('landing.contact.emailHint', 'Responses within one business day')}
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--panel)] p-5">
            <div className="flex items-center gap-2.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              <MapPin className="h-4 w-4 text-[var(--accent-gold-text)]" aria-hidden="true" />
              <span>{t('landing.contact.office', 'Herat office')}</span>
            </div>
            <p className="mt-3 text-sm font-medium text-[var(--text-primary)]">
              {t('landing.contact.officeLine1', 'Herat Customs Department')}
            </p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {t('landing.contact.officeLine2', 'Herat, Afghanistan')}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
