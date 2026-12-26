interface LandingAtmosphereProps {
  /** Ambient warm-gold radial glow placement matching the cinematic hero palette. */
  position?: 'top-end' | 'top-start' | 'bottom-center' | 'center-end';
}

const POSITION_GRADIENTS: Record<NonNullable<LandingAtmosphereProps['position']>, string> = {
  'top-end':
    'bg-[radial-gradient(ellipse_55%_45%_at_85%_12%,rgba(255,176,103,0.12),transparent_65%),radial-gradient(ellipse_45%_40%_at_15%_92%,rgba(var(--accent-gold-rgb),0.06),transparent_65%)]',
  'top-start':
    'bg-[radial-gradient(ellipse_55%_45%_at_15%_12%,rgba(255,176,103,0.12),transparent_65%),radial-gradient(ellipse_45%_40%_at_85%_88%,rgba(var(--accent-gold-rgb),0.06),transparent_65%)]',
  'bottom-center':
    'bg-[radial-gradient(ellipse_65%_50%_at_50%_95%,rgba(255,176,103,0.13),transparent_65%)]',
  'center-end':
    'bg-[radial-gradient(ellipse_50%_55%_at_82%_50%,rgba(255,176,103,0.11),transparent_68%)]',
};

/**
 * Shared warm-gold atmospheric wash matching CinematicHero's ambient horizon
 * so every landing section feels part of one continuous visual system.
 */
export default function LandingAtmosphere({ position = 'top-end' }: LandingAtmosphereProps) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 ${POSITION_GRADIENTS[position]}`}
    />
  );
}
