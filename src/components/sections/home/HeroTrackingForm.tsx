'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export default function HeroTrackingForm() {
  const { t } = useTranslation();
  const [trackingInput, setTrackingInput] = useState('');
  const router = useRouter();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const container = trackingInput.trim();
    if (!container) {
      router.push('/tracking');
      return;
    }

    const params = new URLSearchParams({ container });
    router.push(`/tracking?${params.toString()}`);
  };

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-lg">
      <div className="flex items-center rounded-xl border border-[var(--border)] bg-[var(--panel)] p-1.5 transition-colors focus-within:border-[var(--text-primary)] focus-within:ring-2 focus-within:ring-[#D4AF37]/25">
        <div className="ps-3 text-[var(--text-secondary)]" aria-hidden="true">
          <Search className="h-4 w-4" />
        </div>
        <input
          type="text"
          value={trackingInput}
          onChange={(event) => setTrackingInput(event.target.value)}
          placeholder={t('landing.trackingPreview.placeholder', 'Container # or VIN (e.g., UETU6059142)')}
          aria-label={t('hero.cinematic.trackAriaLabel', 'Container number or VIN')}
          className="w-full min-w-0 bg-transparent px-3 py-2.5 text-base text-[var(--text-primary)] outline-none placeholder:text-[var(--text-secondary)]/75"
        />
        <button
          type="submit"
          className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--text-primary)] px-4 text-sm font-medium text-[var(--panel)] transition-opacity hover:opacity-90 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
        >
          <span>{t('landing.trackingPreview.trackCta', 'Track')}</span>
          <ArrowRight className="h-4 w-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}
