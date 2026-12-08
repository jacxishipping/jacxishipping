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

export function JXAvatar({ name = 'User', src, shape = 'circle', size = 'md', gradientClass = '', className = '' }: JXAvatarProps) {
  const initial = name.trim().charAt(0).toUpperCase() || 'U';
  const sizeClass = size === 'sm' ? 'h-8 w-8 text-[12px]' : size === 'lg' ? 'h-20 w-20 text-[20px]' : 'h-10 w-10 text-[14px]';
  const shapeClass = shape === 'circle' ? 'rounded-full' : 'rounded-lg';

  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={name} className={`object-cover ${sizeClass} ${shapeClass} ${className}`} />
  ) : (
    <span
      className={`inline-flex shrink-0 items-center justify-center font-semibold ${gradientClass ? `bg-gradient-to-br ${gradientClass} text-[var(--accent-gold-foreground)]` : 'bg-[var(--background)] text-[var(--text-primary)]'} ${sizeClass} ${shapeClass} ${className}`}
      aria-label={name}
    >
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

const JX_BUTTON_VARIANTS: Record<NonNullable<JXButtonProps['variant']>, string> = {
  contained: 'border-transparent',
  solid: 'border-transparent',
  outlined: 'bg-transparent',
  outline: 'bg-transparent',
  text: 'border-transparent bg-transparent',
  soft: '',
  glass: 'bg-[rgba(var(--panel-rgb),0.72)] backdrop-blur-[12px]',
};

const JX_BUTTON_TONES: Record<NonNullable<JXButtonProps['tone']>, { solid: string; outline: string; soft: string }> = {
  primary: {
    solid: 'bg-[var(--accent-gold)] text-[var(--accent-gold-foreground)]',
    outline: 'border-[var(--accent-gold)] text-[var(--accent-gold-text)]',
    soft: 'border-[rgba(var(--accent-gold-rgb),0.35)] bg-[rgba(var(--accent-gold-rgb),0.12)] text-[var(--accent-gold-text)]',
  },
  secondary: {
    solid: 'bg-[var(--text-primary)] text-[var(--panel)]',
    outline: 'border-[var(--border)] text-[var(--text-primary)]',
    soft: 'border-[var(--border)] bg-[var(--background)] text-[var(--text-secondary)]',
  },
  success: {
    solid: 'bg-[var(--success)] text-white',
    outline: 'border-[var(--success)] text-[var(--success-dark)]',
    soft: 'border-[rgba(var(--success-rgb),0.28)] bg-[rgba(var(--success-rgb),0.08)] text-[var(--success-dark)]',
  },
  warning: {
    solid: 'bg-[var(--warning)] text-[var(--text-primary)]',
    outline: 'border-[var(--warning)] text-[var(--warning-dark)]',
    soft: 'border-[rgba(var(--warning-rgb),0.28)] bg-[rgba(var(--warning-rgb),0.08)] text-[var(--warning-dark)]',
  },
  danger: {
    solid: 'bg-[var(--error)] text-white',
    outline: 'border-[var(--error)] text-[var(--error-dark)]',
    soft: 'border-[rgba(var(--error-rgb),0.28)] bg-[rgba(var(--error-rgb),0.08)] text-[var(--error-dark)]',
  },
  neutral: {
    solid: 'bg-[var(--background)] text-[var(--text-primary)]',
    outline: 'border-[var(--border)] text-[var(--text-secondary)]',
    soft: 'border-[var(--border)] bg-[var(--background)] text-[var(--text-secondary)]',
  },
};

export function JXButton({
  variant = 'contained',
  tone = 'primary',
  size = 'md',
  spring: _spring,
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
  const toneSet = JX_BUTTON_TONES[tone];
  const toneClass =
    variant === 'outlined' || variant === 'outline'
      ? toneSet.outline
      : variant === 'text' || variant === 'glass'
        ? `border-transparent ${toneSet.outline.replace(/^border-\S+\s*/, '')}`
        : variant === 'soft'
          ? toneSet.soft
          : toneSet.solid;
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-lg border font-semibold shadow-none transition-colors ${JX_BUTTON_VARIANTS[variant]} ${toneClass} ${sizeClass} ${fullWidth ? 'w-full' : ''} ${className}`}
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
          : 'border-[var(--border)] bg-[var(--background)] text-[var(--text-secondary)]';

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
