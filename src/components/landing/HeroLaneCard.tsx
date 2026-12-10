import type { CSSProperties } from 'react';

const MAIN_ROUTE = 'M 58 178 C 130 96, 190 64, 262 88 C 320 108, 400 96, 466 128';
const GULF_ROUTE = 'M 58 178 C 150 230, 250 232, 330 196 C 380 174, 420 150, 466 128';

const laneUpdates = [
  'Container TRKU4441025 cleared Herat customs',
  '3 vehicles loaded · Mersin sailing confirmed',
  'New departure · Jebel Ali → Kabul',
  'VIN 1HGCM82633A004352 delivered · Kandahar',
];

const milestones = [
  { label: 'Pickup', state: 'done' },
  { label: 'Port', state: 'done' },
  { label: 'Ocean', state: 'active' },
  { label: 'Customs', state: 'todo' },
  { label: 'Herat', state: 'todo' },
] as const;

const nodes = [
  { id: 'usa', x: 58, y: 178, label: 'LONG BEACH, US', sub: null, primary: false },
  { id: 'mersin', x: 262, y: 88, label: 'MERSIN, TR', sub: null, primary: false },
  { id: 'uae', x: 330, y: 196, label: 'JEBEL ALI, AE', sub: null, primary: false },
  { id: 'herat', x: 466, y: 128, label: 'HERAT, AF', sub: 'Customs hub', primary: true },
];

function MapNode({ x, y, label, sub, primary }: (typeof nodes)[number]) {
  return (
    <g>
      {primary && <circle cx={x} cy={y} r="18" fill="url(#lane-node-glow)" className="motion-pulse" />}
      <circle
        cx={x}
        cy={y}
        r={primary ? 10 : 7}
        fill="none"
        stroke="var(--accent-gold)"
        strokeOpacity={primary ? 0.85 : 0.5}
        strokeWidth="1.2"
      />
      <circle
        cx={x}
        cy={y}
        r={primary ? 3.8 : 2.8}
        fill={primary ? 'var(--accent-gold)' : 'var(--text-primary)'}
      />
      <text
        x={x}
        y={y - 17}
        textAnchor="middle"
        fill="var(--text-primary)"
        fontSize="9.5"
        fontWeight="700"
        letterSpacing="0.08em"
      >
        {label}
      </text>
      {sub && (
        <text
          x={x}
          y={y + 25}
          textAnchor="middle"
          fill="var(--text-secondary)"
          fontSize="8"
          fontWeight="500"
        >
          {sub}
        </text>
      )}
    </g>
  );
}

export default function HeroLaneCard() {
  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--panel)] shadow-[var(--shadow-overlay)]">
      <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-4 py-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
          <span className="relative flex h-2 w-2" aria-hidden="true">
            <span className="motion-pulse absolute inline-flex h-full w-full rounded-full bg-[var(--accent-gold)]" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--accent-gold)]" />
          </span>
          Live lane
          <span className="hidden font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--text-secondary)] sm:inline">
            JX-2481
          </span>
        </div>
        <span className="rounded-full border border-[var(--border)] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
          Mersin corridor
        </span>
      </div>

      <div className="group relative overflow-hidden bg-[var(--background)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-80 [background-image:radial-gradient(circle_at_1px_1px,var(--border)_1px,transparent_0)] [background-size:18px_18px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_45%,rgba(var(--accent-gold-rgb),0.16),transparent_62%)]"
        />

        <svg
          viewBox="0 0 520 260"
          className="relative h-auto w-full"
          role="img"
          aria-label="Live route from Long Beach, USA through Mersin, Turkey or Jebel Ali, UAE into Herat, Afghanistan"
        >
          <defs>
            <linearGradient id="lane-stroke" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="var(--accent-gold)" stopOpacity="0.35" />
              <stop offset="45%" stopColor="var(--accent-gold)" />
              <stop offset="100%" stopColor="var(--accent-gold)" stopOpacity="0.85" />
            </linearGradient>
            <radialGradient id="lane-node-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="var(--accent-gold)" stopOpacity="0.55" />
              <stop offset="100%" stopColor="var(--accent-gold)" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Graticule: faint latitude/longitude arcs for an atlas feel */}
          <g fill="none" stroke="var(--border)" strokeWidth="0.6">
            <path d="M -40 62 Q 260 18 560 62" />
            <path d="M -40 132 Q 260 88 560 132" />
            <path d="M -40 202 Q 260 158 560 202" />
            <path d="M 120 -20 Q 92 130 120 280" />
            <path d="M 262 -20 Q 234 130 262 280" />
            <path d="M 404 -20 Q 376 130 404 280" />
          </g>

          {/* Soft glow under the active route */}
          <path
            d={MAIN_ROUTE}
            fill="none"
            stroke="var(--accent-gold)"
            strokeWidth="10"
            strokeOpacity="0.14"
            strokeLinecap="round"
            className="opacity-70 blur-[6px] transition-opacity duration-300 group-hover:opacity-100"
          />

          {/* Secondary overland link */}
          <path
            d={GULF_ROUTE}
            fill="none"
            stroke="var(--accent-gold)"
            strokeOpacity="0.45"
            strokeWidth="1.6"
            strokeDasharray="4 7"
            strokeLinecap="round"
          />

          {/* Main route: draw-in then a slow travelling highlight */}
          <path
            d={MAIN_ROUTE}
            fill="none"
            stroke="url(#lane-stroke)"
            strokeWidth="2.6"
            strokeLinecap="round"
            pathLength={1}
            className="motion-draw"
            style={{ '--draw-length': 1 } as CSSProperties}
          />
          <path
            d={MAIN_ROUTE}
            fill="none"
            stroke="var(--accent-gold)"
            strokeWidth="3.2"
            strokeLinecap="round"
            pathLength={1}
            className="motion-comet"
          />

          {nodes.map((node) => (
            <MapNode key={node.id} {...node} />
          ))}
        </svg>

        <div className="absolute left-4 top-4 flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--panel)]/90 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)] backdrop-blur">
          <span className="motion-pulse h-1.5 w-1.5 rounded-full bg-[var(--accent-gold)]" aria-hidden="true" />
          Live network
        </div>

        <div className="absolute bottom-3 left-4 flex items-center gap-3 text-[9px] font-semibold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
          <span className="flex items-center gap-1.5">
            <span className="h-px w-4 bg-[var(--accent-gold)]" aria-hidden="true" />
            Ocean
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-4 border-t border-dashed border-[var(--accent-gold)]" aria-hidden="true" />
            Overland
          </span>
        </div>

        <div className="absolute bottom-3 right-4 rounded-full border border-[var(--border)] bg-[var(--panel)]/90 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)] backdrop-blur">
          7,842 mi · 38 days
        </div>
      </div>

      <div className="border-t border-[var(--border)] px-4 py-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
              JX-2481 · 2019 Toyota Hilux
            </p>
            <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
              Los Angeles → Herat · TRKU4441025
            </p>
          </div>
          <span className="shrink-0 rounded-full border border-[rgba(var(--accent-gold-rgb),0.4)] bg-[rgba(var(--accent-gold-rgb),0.12)] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--accent-gold-text)]">
            In transit
          </span>
        </div>

        <div className="mt-4">
          <div className="flex items-center justify-between text-[11px] font-medium text-[var(--text-secondary)]">
            <span>Journey progress</span>
            <span className="tabular-nums text-[var(--text-primary)]">64%</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--border)]">
            <div
              className="motion-scale-x h-full rounded-full bg-[var(--accent-gold)]"
              style={{ width: '64%' }}
            />
          </div>
          <ol className="mt-2.5 flex items-center justify-between text-[10px] font-medium">
            {milestones.map((milestone) => (
              <li
                key={milestone.label}
                className={
                  milestone.state === 'active'
                    ? 'text-[var(--accent-gold-text)]'
                    : milestone.state === 'done'
                      ? 'text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)]'
                }
              >
                {milestone.label}
              </li>
            ))}
          </ol>
        </div>
      </div>

      <div className="border-t border-[var(--border)] bg-[var(--background)] px-4 py-3">
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
          Latest updates
        </p>
        <div
          className="mt-1.5 h-7 overflow-hidden"
          style={{ '--ticker-step': '28px' } as CSSProperties}
        >
          <div className="motion-ticker">
            {[...laneUpdates, laneUpdates[0]].map((update, index) => (
              <p
                key={`${update}-${index}`}
                className="flex h-7 items-center gap-2 text-xs text-[var(--text-secondary)]"
              >
                <span className="h-1 w-1 shrink-0 rounded-full bg-[var(--accent-gold)]" aria-hidden="true" />
                <span className="truncate">{update}</span>
              </p>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
