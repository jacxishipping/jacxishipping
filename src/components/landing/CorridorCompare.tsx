import Link from 'next/link';
import { ArrowRight, Clock, MapPin, Ship, Container } from 'lucide-react';
import SectionHeading from '@/components/landing/SectionHeading';
import SectionDecor from '@/components/landing/SectionDecor';
import Reveal from '@/components/landing/Reveal';

const corridors = [
  {
    id: 'mersin',
    name: 'Mersin corridor',
    icon: Ship,
    transit: '35–45 days',
    ports: 'Mersin, Turkey → Islam Qala / Herat',
    bestFor: 'Herat, Kabul and the northern provinces',
    notes: 'Mediterranean sailing, then controlled overland transit. Strong choice when departure schedules line up.',
  },
  {
    id: 'uae',
    name: 'UAE corridor',
    icon: Container,
    transit: '30–40 days',
    ports: 'Jebel Ali, UAE → Islam Qala / Herat',
    bestFor: 'Kabul, Kandahar and the southern provinces',
    notes: 'Gulf transshipment with frequent consolidation. Usually the fastest option for southern and eastern delivery.',
  },
];


export default function CorridorCompare() {
  return (
    <section className="relative overflow-hidden border-t border-[var(--border)] bg-[var(--panel)] py-20 sm:py-24">
      <SectionDecor variant="grid" className="right-0 top-0 h-56 w-56 opacity-30" />
      <SectionDecor variant="plus" className="bottom-6 left-0 h-24 w-56 opacity-25" />
      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <SectionHeading
            eyebrow="Choose your lane"
            title="Mersin or UAE? Compare the two corridors."
            description="Both routes end in Afghanistan - the right one depends on your destination province, timing and the sailing schedule."
            action={
              <Link
                href="/#quote"
                className="group inline-flex w-fit items-center gap-1.5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:text-[var(--accent-gold-text)]"
              >
                Get a lane quote
                <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
            }
          />
        </Reveal>

        <div className="mt-10 grid gap-5 lg:grid-cols-2">
          {corridors.map((corridor, index) => {
            const Icon = corridor.icon;
            return (
              <Reveal key={corridor.id} delay={index * 90}>
                <div className="group h-full rounded-2xl border border-[var(--border)] bg-[var(--background)] p-6 transition-[transform,border-color] duration-300 ease-out hover:-translate-y-1 hover:border-[rgba(var(--accent-gold-rgb),0.45)] sm:p-7">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--panel)] text-[var(--accent-gold-text)]">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <h3 className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                        {corridor.name}
                      </h3>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--panel)] px-2.5 py-1 text-xs font-medium tabular-nums text-[var(--text-secondary)]">
                      <Clock className="h-3 w-3 text-[var(--accent-gold-text)]" aria-hidden="true" />
                      {corridor.transit}
                    </span>
                  </div>

                  <dl className="mt-6 divide-y divide-[var(--border)] border-y border-[var(--border)] text-sm">
                    <div className="flex items-start justify-between gap-4 py-2.5">
                      <dt className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                        <MapPin className="h-3.5 w-3.5" aria-hidden="true" /> Port pair
                      </dt>
                      <dd className="max-w-[62%] text-right font-medium text-[var(--text-primary)]">{corridor.ports}</dd>
                    </div>
                    <div className="flex items-start justify-between gap-4 py-2.5">
                      <dt className="text-[var(--text-secondary)]">Best for</dt>
                      <dd className="max-w-[62%] text-right font-medium text-[var(--text-primary)]">{corridor.bestFor}</dd>
                    </div>
                  </dl>

                  <p className="mt-4 text-sm leading-relaxed text-[var(--text-secondary)]">{corridor.notes}</p>
                </div>
              </Reveal>
            );
          })}
        </div>

        <Reveal delay={120}>
          <p className="mt-6 text-xs text-[var(--text-secondary)]">
            Transit windows are typical ranges, not guarantees - customs clearance and final province affect the total.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
