interface SectionBridgeProps {
  label?: string;
}

/**
 * Quiet transition between the pinned cinematic hero and the normal page
 * flow (and before the closing CTA): a fading rule, a gold diamond and a
 * small uppercase caption.
 */
export default function SectionBridge({ label = 'The journey continues' }: SectionBridgeProps) {
  return (
    <div
      aria-hidden="true"
      className="flex flex-col items-center justify-center gap-2.5 border-b border-[var(--border)] bg-[var(--panel)] py-7"
    >
      <span className="h-7 w-px bg-gradient-to-b from-transparent to-[var(--accent-gold)]" />
      <span className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.22em] text-[var(--text-secondary)]">
        <span className="h-1 w-1 rotate-45 bg-[var(--accent-gold)]" />
        {label}
        <span className="h-1 w-1 rotate-45 bg-[var(--accent-gold)]" />
      </span>
    </div>
  );
}
