import type { CSSProperties } from 'react';

const audiences = [
  'Vehicle importers',
  'Families relocating',
  'Dealers & fleets',
  'Expediters',
];

export default function LandingHero() {
  return (
    <section className="border-b border-[var(--border)] bg-[var(--panel)] pb-12 pt-28 sm:pb-14 sm:pt-32">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-4xl flex-col items-center text-center">
          <div className="flex items-center gap-2">
            <p className="font-mono text-sm font-light text-[var(--text-primary)]">JACXI is for</p>
            <div
              className="h-7 overflow-hidden"
              style={{ '--ticker-step': '28px' } as CSSProperties}
              aria-hidden="true"
            >
              <div className="motion-ticker">
                {[...audiences, audiences[0]].map((audience, index) => (
                  <p
                    key={`${audience}-${index}`}
                    className="flex h-7 items-center whitespace-nowrap text-base font-medium text-[var(--text-primary)]"
                  >
                    {audience}
                  </p>
                ))}
              </div>
            </div>
            <span className="sr-only">{audiences.join(', ')}</span>
          </div>

          <h1 className="mt-6 text-balance text-[2.5rem] font-medium leading-[1.12] tracking-[-0.035em] text-[var(--text-primary)] sm:text-[2.75rem]">
            Vehicle shipping, minus the guesswork.
          </h1>

          <p className="mt-4 max-w-[46rem] text-balance text-lg font-light leading-[1.4] text-[var(--text-secondary)] sm:text-2xl">
            Auction pickup, ocean freight, customs clearance, and delivery across all 34 Afghan
            provinces.
          </p>
        </div>
      </div>
    </section>
  );
}
