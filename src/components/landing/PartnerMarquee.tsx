'use client';

import { useTranslation } from 'react-i18next';

const partners = [
  'Los Angeles',
  'Newark',
  'Houston',
  'Toronto',
  'Mersin',
  'Jebel Ali',
  'Herat',
  'Kabul',
  'Kandahar',
  'Mazar-i-Sharif',
  'Jalalabad',
  'Kunduz',
];

function MarqueeHalf({ ariaHidden = false }: { ariaHidden?: boolean }) {
  return (
    <div className="flex shrink-0 items-center gap-8 pe-8" aria-hidden={ariaHidden || undefined}>
      {partners.map((partner) => (
        <span key={partner} className="flex items-center gap-8 text-sm font-medium text-[var(--text-secondary)]">
          <span className="whitespace-nowrap">{partner}</span>
          <span className="h-1 w-1 shrink-0 rounded-full bg-[var(--accent-gold)]" aria-hidden="true" />
        </span>
      ))}
    </div>
  );
}

export default function PartnerMarquee() {
  const { t } = useTranslation();

  return (
    <section
      aria-label="Ports and delivery hubs in the JACXI network"
      className="overflow-hidden border-y border-[var(--border)] bg-[var(--panel)] py-4"
    >
      <div className="flex items-center gap-6">
        <p className="shrink-0 ps-4 text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--text-secondary)] sm:ps-6">
          {t('landing.marquee.label', 'Moving through')}
        </p>
        <div
          dir="ltr"
          className="relative flex-1 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]"
        >
          <div className="motion-marquee flex w-max">
            <MarqueeHalf />
            <MarqueeHalf ariaHidden />
          </div>
        </div>
      </div>
    </section>
  );
}
