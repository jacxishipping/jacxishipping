'use client';

import { useTranslation } from 'react-i18next';

interface SectionBridgeProps {
  label?: string;
  labelKey?: string;
}

/**
 * Quiet transition between the pinned cinematic hero and the editorial landing flow.
 */
export default function SectionBridge({
  label = 'The journey continues',
  labelKey = 'landing.bridgeJourney',
}: SectionBridgeProps) {
  const { t } = useTranslation();

  return (
    <div
      aria-hidden="true"
      className="relative flex flex-col items-center justify-center gap-2.5 overflow-hidden border-b border-[var(--border)] bg-[var(--background)] py-7"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_40%_90%_at_50%_0%,rgba(var(--accent-gold-rgb),0.10),transparent_70%)]" />
      <span className="relative h-7 w-px bg-gradient-to-b from-[var(--accent-gold)] to-transparent" />
      <span className="relative flex items-center gap-2.5 text-[10px] font-semibold uppercase tracking-[0.24em] text-[var(--accent-gold-text)]">
        <span className="h-px w-5 bg-[var(--accent-gold)]/70" />
        {t(labelKey, label)}
        <span className="h-px w-5 bg-[var(--accent-gold)]/70" />
      </span>
    </div>
  );
}
