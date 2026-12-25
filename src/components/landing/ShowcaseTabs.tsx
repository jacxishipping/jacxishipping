'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import SectionHeading from '@/components/landing/SectionHeading';
import Reveal from '@/components/landing/Reveal';
import SectionDecor from '@/components/landing/SectionDecor';
import { trackEvent } from '@/lib/analytics';
import { cn } from '@/lib/utils';
import { LANDING_CORRIDORS, LANDING_DESTINATIONS } from '@/lib/landing-data';

interface ShowcaseCard {
  title: string;
  subtitle: string;
  meta: string;
}

interface ShowcaseTab {
  id: string;
  label: string;
  cards: ShowcaseCard[];
}

const TABS: ShowcaseTab[] = [
  {
    id: 'corridors',
    label: 'Shipping corridors',
    cards: LANDING_CORRIDORS.map((corridor) => ({
      title: corridor.name,
      subtitle: `${corridor.transitRange} typical transit`,
      meta: corridor.originPorts,
    })),
  },
  {
    id: 'destinations',
    label: 'Destination hubs',
    cards: LANDING_DESTINATIONS.slice(0, 6).map((destination) => ({
      title: destination.cities.join(', '),
      subtitle: `${destination.province} province`,
      meta: `${LANDING_CORRIDORS.find((corridor) => corridor.id === destination.primaryCorridor)?.name ?? 'Compare corridors'} · Typical transit ${destination.transitRange}`,
    })),
  },
  {
    id: 'hubs',
    label: 'Ports',
    cards: LANDING_CORRIDORS.map((corridor) => ({
      title: corridor.originPorts.split(' → ')[0],
      subtitle: 'Origin port',
      meta: corridor.originPorts,
    })),
  },
];

export default function ShowcaseTabs() {
  const [active, setActive] = useState(TABS[0].id);
  const tab = TABS.find((item) => item.id === active) ?? TABS[0];

  return (
    <section className="relative overflow-hidden border-b border-[var(--border)] bg-[var(--background)] py-20 sm:py-24">
      <SectionDecor variant="contour" className="-right-14 top-8 h-72 w-72 opacity-40" />
      <SectionDecor variant="plus" className="bottom-8 left-0 h-28 w-64 opacity-30" />
      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <SectionHeading
            eyebrow="Network"
            title="Compare the lanes into Afghanistan."
            description="Static corridor details, destination hubs, and origin ports for planning a shipment."
            action={
              <Link
                href="/#route"
                className="group inline-flex w-fit items-center gap-1.5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:text-[var(--accent-gold-text)]"
              >
                View all routes
                <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
            }
          />
        </Reveal>

        <Reveal delay={80}>
          <div
            role="tablist"
            aria-label="Network highlights"
            className="mt-8 flex flex-wrap items-center gap-2"
          >
          {TABS.map((item) => (
            <button
              key={item.id}
              id={`tab-${item.id}`}
              type="button"
              role="tab"
              aria-selected={active === item.id}
              aria-controls={`panel-${item.id}`}
              onClick={() => {
                setActive(item.id);
                trackEvent('showcase_tab', { tab: item.id });
              }}
              className={cn(
                'rounded-full px-4 py-2 text-sm font-medium transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)] active:scale-[0.97]',
                active === item.id
                  ? 'bg-[var(--text-primary)] text-[var(--panel)] hover:bg-[var(--jx-accent-500)] hover:text-[var(--accent-gold-foreground)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--panel)] hover:text-[var(--text-primary)]'
              )}
            >
              {item.label}
            </button>
          ))}
          </div>
        </Reveal>

        <div
          key={active}
          id={`panel-${active}`}
          role="tabpanel"
          aria-labelledby={`tab-${active}`}
          className="motion-slide-in mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {tab.cards.map((card) => (
            <article
              key={card.title}
              className="group flex flex-col rounded-xl border border-[var(--border)] bg-[var(--panel)] p-5 transition-[transform,border-color] duration-300 ease-out hover:-translate-y-1 hover:border-[var(--text-primary)]/25"
            >
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">{card.title}</h3>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">{card.subtitle}</p>
              </div>
              <p className="mt-5 border-t border-[var(--border)] pt-3 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                {card.meta}
              </p>
            </article>
          ))}
          <Link
            href="/#quote"
            className="group flex flex-col justify-between gap-4 rounded-xl border border-dashed border-[var(--border)] bg-[var(--panel)] p-5 transition-[transform,border-color] duration-300 ease-out hover:-translate-y-1 hover:border-[var(--accent-gold)] sm:col-span-2 lg:col-span-3"
          >
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--accent-gold-text)]">Planning a shipment?</p>
              <h3 className="mt-2 text-lg font-semibold tracking-tight text-[var(--text-primary)]">Get a firm lane quote</h3>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">Mersin and UAE corridors priced side by side, with export paperwork and clearance guidance included.</p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent-gold-text)]">
              Start a quote
              <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden="true" />
            </span>
          </Link>
        </div>
      </div>
    </section>
  );
}
