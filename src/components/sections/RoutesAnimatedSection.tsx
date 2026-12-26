'use client';

import { Clock, Container, MapPin, Ship } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import LandingAtmosphere from '@/components/landing/LandingAtmosphere';
import SectionHeading from '@/components/landing/SectionHeading';
import { LANDING_CORRIDORS } from '@/lib/landing-data';

const corridorIcons = { mersin: Ship, uae: Container } as const;

const primaryHubs = [
  'Herat',
  'Kabul',
  'Kandahar',
  'Mazar-i-Sharif',
  'Jalalabad',
  'Kunduz',
] as const;

const nodes = [
  { id: 'canada', x: 250, y: 168, label: 'Canada' },
  { id: 'usa', x: 230, y: 222, label: 'USA' },
  { id: 'mersin', x: 555, y: 230, label: 'Mersin' },
  { id: 'uae', x: 604, y: 306, label: 'UAE' },
  { id: 'afghanistan', x: 632, y: 250, label: 'Afghanistan' },
];

const paths = [
  'M 250 168 Q 390 92 555 230 Q 600 220 632 250',
  'M 230 222 Q 398 150 555 230 Q 600 220 632 250',
  'M 250 168 Q 430 178 604 306 Q 632 290 632 250',
  'M 230 222 Q 430 230 604 306 Q 632 290 632 250',
];

export default function RoutesAnimatedSection() {
  const { t } = useTranslation();

  return (
    <section
      id="route"
      className="relative overflow-hidden border-b border-[var(--border)] bg-[var(--background)] py-20 sm:py-24 scroll-mt-16"
    >
      <div id="routes" className="absolute -top-16" aria-hidden="true" />
      <LandingAtmosphere position="top-end" />

      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-[1.05fr_1.1fr] lg:items-center">
          <div>
            <SectionHeading
              eyebrow={t('landing.routes.eyebrow', 'Shipping corridors')}
              title={t('landing.routes.title', 'Two direct routes into Afghanistan.')}
              description={t(
                'landing.routes.description',
                'We coordinate pickups from across the USA and Canada and route each shipment through Mersin or UAE based on schedule, lane cost, and destination province.',
              )}
            />

            <div className="mt-8 space-y-4">
              {LANDING_CORRIDORS.map((corridor, index) => {
                const Icon = corridorIcons[corridor.id];
                const name = t(`landing.routes.corridors.${corridor.id}.name`, corridor.name);
                const bestFor = t(`landing.routes.corridors.${corridor.id}.bestFor`, corridor.bestFor);
                const notes = t(`landing.routes.corridors.${corridor.id}.notes`, corridor.notes);

                return (
                  <div
                    key={corridor.id}
                    className="rounded-3xl border border-[var(--border)] bg-[var(--panel)]/85 p-6 backdrop-blur-md transition-colors duration-300 hover:border-[rgba(var(--accent-gold-rgb),0.45)]"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--background)] text-[var(--accent-gold-text)]">
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </div>
                        <div>
                          <span className="block font-mono text-[10px] font-semibold tracking-[0.2em] text-[var(--accent-gold-text)]">
                            0{index + 1}
                          </span>
                          <h3 className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
                            {name}
                          </h3>
                        </div>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--background)]/80 px-3 py-1 text-xs font-medium text-[var(--text-secondary)] tabular-nums">
                        <Clock className="h-3 w-3 text-[var(--accent-gold-text)]" aria-hidden="true" />
                        {t('landing.routes.typicalPrefix', 'Typical')} {corridor.transitRange}
                      </span>
                    </div>

                    <dl className="mt-4 divide-y divide-[var(--border)] border-y border-[var(--border)] text-xs sm:text-sm">
                      <div className="flex items-start justify-between gap-4 py-2.5">
                        <dt className="flex shrink-0 items-center gap-1.5 text-[var(--text-secondary)]">
                          <MapPin className="h-3.5 w-3.5 text-[var(--accent-gold-text)]" aria-hidden="true" />
                          {t('landing.routes.portPair', 'Port pair')}
                        </dt>
                        <dd className="text-end font-medium text-[var(--text-primary)]">
                          {corridor.originPorts}
                        </dd>
                      </div>
                      <div className="flex items-start justify-between gap-4 py-2.5">
                        <dt className="shrink-0 text-[var(--text-secondary)]">
                          {t('landing.routes.bestFor', 'Best for')}
                        </dt>
                        <dd className="text-end font-medium text-[var(--text-primary)]">{bestFor}</dd>
                      </div>
                    </dl>

                    <p className="mt-3.5 text-sm leading-relaxed text-[var(--text-secondary)]">{notes}</p>
                  </div>
                );
              })}
            </div>

            <p className="mt-4 text-xs text-[var(--text-secondary)]">
              {t(
                'landing.routes.disclaimer',
                'Transit windows are typical planning ranges, not guarantees — customs clearance and final province affect total time.',
              )}
            </p>
          </div>

          <div className="rounded-3xl border border-[var(--border)] bg-[var(--panel)]/85 p-3.5 backdrop-blur-md">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-[var(--background)]">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_65%_55%_at_55%_50%,rgba(255,176,103,0.14),transparent_65%)]" />
              <div className="absolute inset-0 bg-[url('/world-map.svg')] bg-cover bg-center bg-no-repeat opacity-20 dark:invert dark:opacity-15" />

              <svg
                viewBox="0 0 950 620"
                className="absolute inset-0 h-full w-full"
                preserveAspectRatio="xMidYMid meet"
                role="img"
                aria-label="Shipping corridors from USA and Canada via Mersin and UAE to Afghanistan"
              >
                {paths.map((d, i) => (
                  <path
                    key={`route-${i}`}
                    d={d}
                    fill="none"
                    stroke="var(--accent-gold)"
                    strokeOpacity={i < 2 ? 0.9 : 0.65}
                    strokeWidth="2.5"
                    strokeDasharray={i < 2 ? undefined : '6 6'}
                    strokeLinecap="round"
                  />
                ))}

                {nodes.map((node) => (
                  <g key={node.id}>
                    <circle cx={node.x} cy={node.y} r="5.5" fill="var(--text-primary)" />
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r="10"
                      fill="none"
                      stroke="var(--accent-gold)"
                      strokeWidth="1.5"
                    />
                    <text
                      x={node.x}
                      y={node.y - 16}
                      fill="var(--text-primary)"
                      fontSize="14"
                      fontWeight="600"
                      textAnchor="middle"
                    >
                      {node.label}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-6 text-xs text-[var(--text-secondary)]">
          <span className="me-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-gold-text)]">
            <span className="h-px w-4 bg-[var(--accent-gold)]" aria-hidden="true" />
            {t('landing.routes.deliveryHubs', 'Primary hubs')}
          </span>
          {primaryHubs.map((hub) => (
            <span
              key={hub}
              className="rounded-full border border-[var(--border)] bg-[var(--panel)]/80 px-3 py-1 font-medium text-[var(--text-primary)]"
            >
              {hub}
            </span>
          ))}
          <span className="rounded-full border border-[rgba(var(--accent-gold-rgb),0.4)] bg-[rgba(var(--accent-gold-rgb),0.1)] px-3 py-1 font-semibold text-[var(--accent-gold-text)]">
            {t('landing.routes.allProvincesSuffix', 'and all 34 Afghan provinces')}
          </span>
        </div>
      </div>
    </section>
  );
}
