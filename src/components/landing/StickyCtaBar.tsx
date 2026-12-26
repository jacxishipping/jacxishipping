'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, MapPin, MessageCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { trackEvent } from '@/lib/analytics';

const PUBLIC_WHATSAPP_DIGITS =
  (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '93704117413').replace(/[^\d]/g, '') || '93704117413';

const WHATSAPP_URL =
  `https://wa.me/${PUBLIC_WHATSAPP_DIGITS}?text=` +
  encodeURIComponent('Hello JACXI, I would like a quote for vehicle shipping to Afghanistan.');

/**
 * Appears after the cinematic hero and retires once the quote form is close,
 * so the landing page always keeps a conversion path in reach.
 */
export default function StickyCtaBar() {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const update = () => {
      const quote = document.getElementById('quote');
      const heroAfter = document.getElementById('hero-after');
      const heroEnd = heroAfter
        ? heroAfter.getBoundingClientRect().top + window.scrollY
        : window.innerHeight * 1.2;
      const quoteTop = quote ? quote.getBoundingClientRect().top + window.scrollY : Number.POSITIVE_INFINITY;
      setVisible(window.scrollY > heroEnd && window.scrollY < quoteTop - window.innerHeight * 0.4);
    };

    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  return (
    <div
      aria-hidden={!visible}
      className={`fixed inset-x-0 bottom-0 z-[90] border-t border-[var(--border)] bg-[var(--panel)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md transition-transform duration-300 ease-out ${
        visible ? 'translate-y-0' : 'pointer-events-none translate-y-full'
      }`}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
        <p className="hidden text-xs font-medium text-[var(--text-secondary)] sm:block">
          {t('landing.sticky.copy', 'Ready to move a vehicle? Firm lane pricing in one business day.')}
        </p>
        <div className="flex flex-1 items-center gap-2 sm:flex-none">
          <Link
            href="/#quote"
            onClick={() => trackEvent('cta_click', { surface: 'sticky', action: 'quote' })}
            className="group inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-full bg-[var(--accent-gold)] px-5 text-sm font-semibold text-[var(--accent-gold-foreground)] transition-opacity duration-300 hover:opacity-90 sm:flex-none"
          >
            <span>{t('landing.sticky.quote', 'Get a quote')}</span>
            <ArrowRight
              className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
          <Link
            href="/tracking"
            onClick={() => trackEvent('cta_click', { surface: 'sticky', action: 'track' })}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-[var(--border)] px-4 text-sm font-semibold text-[var(--text-primary)] transition-colors duration-300 hover:bg-[var(--background)]"
          >
            <MapPin className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">{t('landing.sticky.track', 'Track')}</span>
          </Link>
          <a
            href={WHATSAPP_URL}
            onClick={() => trackEvent('cta_click', { surface: 'sticky', action: 'whatsapp' })}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t('landing.sticky.whatsappAria', 'Chat with JACXI on WhatsApp')}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] text-[var(--text-secondary)] transition-colors duration-300 hover:text-[var(--text-primary)]"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}
