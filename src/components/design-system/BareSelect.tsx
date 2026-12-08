'use client';

import { ChevronDown } from 'lucide-react';
import type { ReactNode, SelectHTMLAttributes } from 'react';

/**
 * Bare select with the Jacxi field look (no label) — filter dropdowns and
 * table-cell editors. Keeps the native event `onChange` so call sites can
 * read `event.target.value` directly.
 *
 * This is the shared version of the copy that used to live in seven dashboard
 * pages (containers/[id], finance/companies, finance/companies/[id],
 * finance/office-expenses, invoices, partner-portals/[portalId], users/new).
 */
export type BareSelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'> & {
  options: { value: string | number; label: string; disabled?: boolean }[];
  placeholder?: string;
  error?: boolean;
  size?: 'small' | 'medium';
  leftIcon?: ReactNode;
};

export default function BareSelect({
  options,
  placeholder,
  error = false,
  size = 'small',
  leftIcon,
  className,
  style,
  ...rest
}: BareSelectProps) {
  return (
    <div className="relative">
      {leftIcon && (
        <span className="pointer-events-none absolute left-3 top-1/2 flex -translate-y-1/2 text-[var(--text-secondary)]">
          {leftIcon}
        </span>
      )}
      <select
        {...rest}
        aria-invalid={error || undefined}
        style={style}
        className={[
          'w-full appearance-none rounded-lg border bg-[var(--background)] text-[var(--text-primary)] outline-none transition-colors',
          // 16px on phones so iOS Safari does not zoom the page on focus.
          size === 'small' ? 'px-2.5 py-1.5 text-base sm:!text-[0.8125rem]' : 'px-3 py-2 text-base sm:!text-[0.875rem]',
          leftIcon ? 'pl-9' : '',
          'pr-9',
          error
            ? 'border-[var(--error)] focus:border-[var(--error)] focus:ring-2 focus:ring-[rgba(var(--error-rgb),0.2)]'
            : 'border-[rgba(var(--border-rgb),0.9)] hover:border-[var(--border)] focus:border-[var(--accent-gold)] focus:ring-2 focus:ring-[rgba(var(--accent-gold-rgb),0.2)]',
          rest.disabled ? 'opacity-50' : '',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.map((option) => (
          <option key={option.value} value={String(option.value)} disabled={option.disabled}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]"
        aria-hidden="true"
      />
    </div>
  );
}
