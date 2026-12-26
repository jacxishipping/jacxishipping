'use client';

import Link from 'next/link';
import { Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import LandingAtmosphere from '@/components/landing/LandingAtmosphere';
import Reveal from '@/components/landing/Reveal';
import SectionHeading from '@/components/landing/SectionHeading';
import SpotlightCard from '@/components/landing/SpotlightCard';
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
      className="relative overflow-hidden border-b border-[var(--border)] bg-[var(--background)] py-20 sm:py-24 scroll-mt-16"
    >
      <div id="contact-us" className="absolute -top-16" aria-hidden="true" />
      <LandingAtmosphere position="bottom-center" />

      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow={t('landing.contact.eyebrow', 'Direct contact')}
          title={t('landing.contact.title', 'Speak with a shipping coordinator.')}
          action={
            <div className="flex flex-wrap items-center gap-3">
              <a
                href={`https://wa.me/${PUBLIC_WHATSAPP_DIGITS}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--panel)]/85 px-5 text-sm font-semibold text-[var(--text-primary)] backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-[rgba(var(--accent-gold-rgb),0.5)] hover:bg-[var(--panel)] active:scale-[0.98]"
              >
                <MessageCircle className="h-4 w-4 text-[var(--success-dark)]" aria-hidden="true" />
                <span>{t('landing.contact.whatsapp', 'Chat on WhatsApp')}</span>
              </a>

              <Link
                href={isAuthenticated ? '/dashboard' : '/auth/signin'}
                className="btn-gold-sheen inline-flex h-11 items-center rounded-full bg-[var(--accent-gold)] px-6 text-sm font-semibold text-[var(--accent-gold-foreground)]"
              >
                {isAuthenticated
                  ? t('landing.contact.openDashboard', 'Open dashboard')
                  : t('landing.contact.customerPortal', 'Customer portal')}
              </Link>
            </div>
          }
        />

        <div className="mt-10 grid gap-5 sm:grid-cols-3">
          <Reveal delay={0}>
            <SpotlightCard className="card-interactive group h-full rounded-3xl border border-[var(--border)] bg-[var(--panel)]/85 p-6 backdrop-blur-md">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--background)] text-[var(--accent-gold-text)] transition-transform duration-300 group-hover:scale-110">
                  <Phone className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-secondary)]">
                  {t('landing.contact.phone', 'Phone')}
                </span>
              </div>
              <div className="mt-4 space-y-1">
                {contactNumbers.map((number) => (
                  <a
                    key={number.href}
                    href={number.href}
                    dir="ltr"
                    className="block py-1 text-start text-sm font-semibold text-[var(--text-primary)] transition-colors hover:text-[var(--accent-gold-text)]"
                  >
                    {number.label}
                  </a>
                ))}
              </div>
            </SpotlightCard>
          </Reveal>

          <Reveal delay={80}>
            <SpotlightCard className="card-interactive group h-full rounded-3xl border border-[var(--border)] bg-[var(--panel)]/85 p-6 backdrop-blur-md">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--background)] text-[var(--accent-gold-text)] transition-transform duration-300 group-hover:scale-110">
                  <Mail className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-secondary)]">
                  {t('landing.contact.email', 'Email')}
                </span>
              </div>
              <a
                href="mailto:info@jacxi.com"
                dir="ltr"
                className="mt-4 block py-1 text-start text-sm font-semibold text-[var(--text-primary)] transition-colors hover:text-[var(--accent-gold-text)]"
              >
                info@jacxi.com
              </a>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {t('landing.contact.emailHint', 'Responses within one business day')}
              </p>
            </SpotlightCard>
          </Reveal>

          <Reveal delay={160}>
            <SpotlightCard className="card-interactive group h-full rounded-3xl border border-[var(--border)] bg-[var(--panel)]/85 p-6 backdrop-blur-md">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--background)] text-[var(--accent-gold-text)] transition-transform duration-300 group-hover:scale-110">
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-secondary)]">
                  {t('landing.contact.office', 'Herat office')}
                </span>
              </div>
              <p className="mt-4 text-sm font-semibold text-[var(--text-primary)]">
                {t('landing.contact.officeLine1', 'Herat Customs Department')}
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {t('landing.contact.officeLine2', 'Herat, Afghanistan')}
              </p>
            </SpotlightCard>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
