import type { ReactNode } from 'react';

interface SectionHeadingProps {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  id?: string;
}

export default function SectionHeading({ eyebrow, title, description, action, id }: SectionHeadingProps) {
  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        {eyebrow && (
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--accent-gold-text)]">
            {eyebrow}
          </p>
        )}
        <h2
          id={id}
          className="mt-3 text-3xl font-semibold leading-[1.05] tracking-[-0.035em] text-[var(--text-primary)] sm:text-4xl lg:text-[2.75rem]"
        >
          {title}
        </h2>
        {description && (
          <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">{description}</p>
        )}
      </div>
      {action}
    </div>
  );
}
