'use client';

import type { ComponentPropsWithoutRef, ElementType, HTMLAttributes, MouseEventHandler, ReactNode } from 'react';

export type JXBoxProps = HTMLAttributes<HTMLElement> & {
  component?: ElementType;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  border?: boolean;
  surface?: 'canvas' | 'subtle' | 'elevated';
  children?: ReactNode;
  onClick?: MouseEventHandler<HTMLElement>;
  [key: string]: unknown;
};

export function JXBox({ component: Component = 'div', padding, border, surface, children, style, className = '', ...props }: JXBoxProps) {
  const paddingClass = padding === 'sm' ? 'p-3' : padding === 'md' ? 'p-4' : padding === 'lg' ? 'p-6' : '';
  const surfaceClass = surface === 'elevated'
    ? 'border border-[var(--border)] bg-[var(--panel)]'
    : surface === 'subtle'
      ? 'bg-[var(--background)]'
      : '';

  return (
    <Component
      {...props}
      className={`${surfaceClass} ${paddingClass} ${className}`.trim()}
      style={style}
    >
      {children}
    </Component>
  );
}

export function JXDivider({ className = '', ...props }: ComponentPropsWithoutRef<'hr'>) {
  return <hr {...props} className={`h-px border-0 bg-[var(--border)] ${className}`} />;
}

export type JXAvatarProps = {
  name?: string;
  src?: string;
  shape?: 'circle' | 'rounded';
  size?: 'sm' | 'md' | 'lg';
  gradientClass?: string;
  className?: string;
};

export function JXAvatar({ name = 'User', src, shape = 'circle', size = 'md', className = '' }: JXAvatarProps) {
  const initial = name.trim().charAt(0).toUpperCase() || 'U';
  const sizeClass = size === 'sm' ? 'h-8 w-8 text-[12px]' : size === 'lg' ? 'h-20 w-20 text-[20px]' : 'h-10 w-10 text-[14px]';
  const shapeClass = shape === 'circle' ? 'rounded-full' : 'rounded-lg';

  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={name} className={`object-cover ${sizeClass} ${shapeClass} ${className}`} />
  ) : (
    <span className={`inline-flex shrink-0 items-center justify-center bg-[var(--surface-subtle)] font-semibold text-[var(--text-primary)] ${sizeClass} ${shapeClass} ${className}`} aria-label={name}>
      {initial}
    </span>
  );
}

export type JXButtonProps = ComponentPropsWithoutRef<'button'> & {
  variant?: 'contained' | 'outlined' | 'text' | 'outline' | 'solid' | 'soft' | 'glass';
  tone?: 'primary' | 'secondary' | 'success' | 'warning' | 'danger' | 'neutral';
  size?: 'sm' | 'md' | 'lg';
  spring?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  startIcon?: ReactNode;
  endIcon?: ReactNode;
};

export function JXButton({
  variant = 'contained',
  size = 'md',
  spring,
  loading,
  fullWidth,
  startIcon,
  endIcon,
  disabled,
  className = '',
  children,
  ...props
}: JXButtonProps) {
  const sizeClass = size === 'sm' ? 'h-8 px-3 text-xs' : size === 'lg' ? 'h-12 px-5 text-base' : 'h-10 px-4 text-sm';
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-lg border font-semibold shadow-none transition-colors ${sizeClass} ${fullWidth ? 'w-full' : ''} ${className}`}
    >
      {startIcon}
      {loading ? 'Loading...' : children}
      {endIcon}
    </button>
  );
}

export function SpringButton(props: JXButtonProps) {
  return <JXButton {...props} />;
}

export type JXChipProps = {
  label: ReactNode;
  tone?: 'neutral' | 'success' | 'warning' | 'error' | 'info';
  className?: string;
};

export function JXChip({ label, tone = 'neutral', className = '' }: JXChipProps) {
  const toneClass = tone === 'success'
    ? 'border-[rgba(var(--success-rgb),0.28)] bg-[rgba(var(--success-rgb),0.08)] text-[var(--success-dark)]'
    : tone === 'warning'
      ? 'border-[rgba(var(--warning-rgb),0.28)] bg-[rgba(var(--warning-rgb),0.08)] text-[var(--warning-dark)]'
      : tone === 'error'
        ? 'border-[rgba(var(--error-rgb),0.28)] bg-[rgba(var(--error-rgb),0.08)] text-[var(--error-dark)]'
        : tone === 'info'
          ? 'border-[rgba(var(--info-rgb),0.28)] bg-[rgba(var(--info-rgb),0.08)] text-[var(--info-dark)]'
          : 'border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text-secondary)]';

  return <span className={`inline-flex items-center rounded-md border px-2 py-1 text-xs font-medium ${toneClass} ${className}`}>{label}</span>;
}

export function JXThemeProvider({ children }: { children: ReactNode; [key: string]: unknown }) {
  return <>{children}</>;
}

export function useJXTheme() {
  return {
    setMode: (_mode: 'light' | 'dark') => undefined,
    setRadiusScale: (_scale: 'sm' | 'md' | 'lg') => undefined,
  };
}
