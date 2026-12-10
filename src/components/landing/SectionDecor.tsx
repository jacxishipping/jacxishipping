interface SectionDecorProps {
  variant: 'contour' | 'grid' | 'plus' | 'arc' | 'rings';
  className?: string;
}

/**
 * Purely decorative, theme-aware blueprint graphics. Always absolutely
 * positioned and pointer-events-none; pair with `relative` on the section and
 * `relative z-10` on its content.
 */
export default function SectionDecor({ variant, className = '' }: SectionDecorProps) {
  const common = {
    'aria-hidden': true as const,
    'data-decor': variant,
    focusable: 'false' as const,
    className: `pointer-events-none absolute text-[var(--accent-gold)] ${className}`,
  };

  if (variant === 'grid') {
    return (
      <div
        aria-hidden="true"
        data-decor="grid"
        className={`pointer-events-none absolute text-[var(--accent-gold)] [background-image:radial-gradient(circle_at_1px_1px,currentColor_1px,transparent_0)] [background-size:14px_14px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_72%)] ${className}`}
      />
    );
  }

  if (variant === 'contour') {
    return (
      <svg {...common} viewBox="0 0 240 240" fill="none">
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const k = i * 14;
          return (
            <path
              key={i}
              d={`M ${20 + k} ${140 - i * 4} C ${60 + k} ${86 - i * 5}, ${104 + k} ${70 + i * 3}, ${132 + k * 0.6} ${104 - i * 2} S ${196 + k * 0.4} ${182 - i * 3}, ${222} ${150 + i * 4}`}
              stroke="currentColor"
              strokeOpacity={0.5 - i * 0.06}
              strokeWidth="1"
            />
          );
        })}
        <circle cx="132" cy="104" r="2.5" fill="currentColor" fillOpacity="0.7" />
      </svg>
    );
  }

  if (variant === 'plus') {
    return (
      <svg {...common} viewBox="0 0 240 120" fill="none">
        {Array.from({ length: 5 }).map((_, col) =>
          Array.from({ length: 3 }).map((__, row) => (
            <path
              key={`${col}-${row}`}
              d={`M ${20 + col * 50} ${18 + row * 42} h 10 M ${25 + col * 50} ${13 + row * 42} v 10`}
              stroke="currentColor"
              strokeOpacity={0.55 - row * 0.1}
              strokeWidth="1"
            />
          ))
        )}
      </svg>
    );
  }

  if (variant === 'arc') {
    return (
      <svg {...common} viewBox="0 0 240 240" fill="none">
        <path d="M 22 206 C 76 148, 140 106, 214 96" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1" strokeDasharray="4 6" />
        <path d="M 22 206 C 76 148, 140 106, 214 96" stroke="currentColor" strokeOpacity="0.18" strokeWidth="7" strokeLinecap="round" />
        <circle cx="22" cy="206" r="3.5" fill="currentColor" />
        <circle cx="214" cy="96" r="4.5" fill="currentColor" />
        <circle cx="214" cy="96" r="10" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1" />
      </svg>
    );
  }

  return (
    <svg {...common} viewBox="0 0 240 240" fill="none">
      {[46, 74, 102, 130].map((r, i) => (
        <circle
          key={r}
          cx="120"
          cy="120"
          r={r}
          stroke="currentColor"
          strokeOpacity={0.45 - i * 0.08}
          strokeWidth="1"
          strokeDasharray={i % 2 === 0 ? undefined : '2 6'}
        />
      ))}
      <circle cx="120" cy="120" r="3" fill="currentColor" />
    </svg>
  );
}
