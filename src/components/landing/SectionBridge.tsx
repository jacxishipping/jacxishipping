'use client';

import { useTranslation } from 'react-i18next';

interface SectionBridgeProps {
  label?: string;
  labelKey?: string;
}

/**
 * Quiet transition between the pinned cinematic hero and the normal page flow.
 */
export default function SectionBridge({
  label = 'The journey continues',
  labelKey = 'landing.bridgeJourney',
}: SectionBridgeProps) {
  const { t } = useTranslation();

  return (
    <div
      aria-hidden="true"
      className="flex flex-col items-center justify-center gap-2.5 border-b border-[var(--border)] bg-[var(--panel)] py-7"
    >
      <span className="h-7 w-px bg-gradient-to-b from-transparent to-[var(--accent-gold)]" />
      <span className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.22em] text-[var(--text-secondary)]">
        <span className="h-1 w-1 rotate-45 bg-[var(--accent-gold)]" />
        {t(labelKey, label)}
        <span className="h-1 w-1 rotate-45 bg-[var(--accent-gold)]" />
      </span>
    </div>
  );
}
