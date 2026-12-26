import type { ReactNode } from 'react';

interface SectionHeadingProps {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  id?: string;
}

export default function SectionHeading({
  eyebrow,
  title,
  description,
  action,
  id,
}: SectionHeadingProps) {
  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        {eyebrow && (
          <p className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--accent-gold-text)]">
            <span className="h-px w-6 shrink-0 bg-[var(--accent-gold)]" aria-hidden="true" />
            <span>{eyebrow}</span>
          </p>
        )}
        <h2
          id={id}
          className="mt-4 text-3xl font-semibold leading-[1.06] tracking-[-0.035em] text-[var(--text-primary)] sm:text-4xl lg:text-[2.75rem]"
        >
          {title}
        </h2>
        {description && (
          <p className="mt-4 text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
            {description}
          </p>
        )}
      </div>
      {action}
    </div>
  );
}
