'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import SectionHeading from '@/components/landing/SectionHeading';
import Reveal from '@/components/landing/Reveal';
import SectionDecor from '@/components/landing/SectionDecor';
import { trackEvent } from '@/lib/analytics';
import { cn } from '@/lib/utils';

interface ShowcaseCard {
  title: string;
  subtitle: string;
  meta: string;
  progressLabel: string;
  progress: number;
  status: string;
  footer: string;
}

interface ShowcaseTab {
  id: string;
  label: string;
  cards: ShowcaseCard[];
}

const TABS: ShowcaseTab[] = [
  {
    id: 'trending',
    label: 'Trending routes',
    cards: [
      { title: 'Los Angeles → Herat', subtitle: 'Mersin corridor', meta: '18 shipments this month', progressLabel: 'Lane volume', progress: 72, status: 'In transit', footer: 'Updated 1d ago' },
      { title: 'Newark → Kabul', subtitle: 'UAE corridor', meta: '11 shipments this month', progressLabel: 'Lane volume', progress: 54, status: 'Loading', footer: 'Updated 2d ago' },
      { title: 'Toronto → Kandahar', subtitle: 'Mersin corridor', meta: '7 shipments this month', progressLabel: 'Lane volume', progress: 88, status: 'Customs', footer: 'Updated 3h ago' },
      { title: 'Houston → Mazar-i-Sharif', subtitle: 'UAE corridor', meta: '5 shipments this month', progressLabel: 'Lane volume', progress: 31, status: 'Pickup', footer: 'Updated 5h ago' },
      { title: 'Jebel Ali → Herat', subtitle: 'Consolidation sailing', meta: 'Weekly departures', progressLabel: 'Space used', progress: 64, status: 'At sea', footer: 'Updated 1d ago' },
      { title: 'Mersin → Kabul', subtitle: 'Overland leg', meta: 'Biweekly departures', progressLabel: 'Space used', progress: 46, status: 'In transit', footer: 'Updated 6h ago' },
    ],
  },
  {
    id: 'recent',
    label: 'Recently added',
    cards: [
      { title: 'Seattle → Jalalabad', subtitle: 'New lane · Mersin', meta: 'First sailing opening', progressLabel: 'Booked', progress: 12, status: 'Quoted', footer: 'Added 2d ago' },
      { title: 'Montreal → Kunduz', subtitle: 'New lane · UAE', meta: 'First sailing opening', progressLabel: 'Booked', progress: 8, status: 'Quoted', footer: 'Added 3d ago' },
      { title: 'Dubai → Kandahar', subtitle: 'New consolidation', meta: 'Gulf to south route', progressLabel: 'Booked', progress: 21, status: 'Open', footer: 'Added 4d ago' },
      { title: 'Chicago → Ghazni', subtitle: 'New lane · Mersin', meta: 'First sailing opening', progressLabel: 'Booked', progress: 6, status: 'Quoted', footer: 'Added 5d ago' },
      { title: 'Vancouver → Mazar-i-Sharif', subtitle: 'New lane · UAE', meta: 'First sailing opening', progressLabel: 'Booked', progress: 14, status: 'Open', footer: 'Added 6d ago' },
      { title: 'Atlanta → Khost', subtitle: 'New lane · Mersin', meta: 'First sailing opening', progressLabel: 'Booked', progress: 9, status: 'Quoted', footer: 'Added 1w ago' },
    ],
  },
  {
    id: 'hubs',
    label: 'Ports & hubs',
    cards: [
      { title: 'Mersin Port', subtitle: 'Turkey · Mediterranean gateway', meta: 'Ocean + overland handoff', progressLabel: 'Capacity', progress: 82, status: 'Active', footer: 'Daily departures' },
      { title: 'Jebel Ali', subtitle: 'UAE · Gulf transshipment', meta: 'Container consolidation', progressLabel: 'Capacity', progress: 76, status: 'Active', footer: 'Weekly sailings' },
      { title: 'Herat Customs Hub', subtitle: 'Afghanistan · primary entry', meta: 'Import clearance & release', progressLabel: 'Capacity', progress: 68, status: 'Active', footer: 'All 34 provinces' },
      { title: 'Kabul Delivery Hub', subtitle: 'Afghanistan · central dispatch', meta: 'Final-mile coordination', progressLabel: 'Capacity', progress: 59, status: 'Active', footer: 'Daily dispatch' },
      { title: 'Kandahar Hub', subtitle: 'Afghanistan · southern delivery', meta: 'Regional handover', progressLabel: 'Capacity', progress: 44, status: 'Active', footer: 'Scheduled dispatch' },
      { title: 'Bandar Abbas', subtitle: 'Iran · overland link', meta: 'Standby corridor', progressLabel: 'Capacity', progress: 37, status: 'Standby', footer: 'On demand' },
    ],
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
            title="Follow the lanes that move the most cars."
            description="Live corridor volume, new lanes, and the ports that keep shipments moving from North America into Afghanistan."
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
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-semibold text-[var(--text-primary)]">{card.title}</h3>
                  <p className="mt-1 truncate text-xs text-[var(--text-secondary)]">{card.subtitle}</p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--background)] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">
                  <span className="h-1 w-1 rounded-full bg-[var(--accent-gold)]" aria-hidden="true" />
                  {card.status}
                </span>
              </div>

              <div className="mt-5">
                <div className="flex items-center justify-between text-[11px] font-medium text-[var(--text-secondary)]">
                  <span>{card.progressLabel}</span>
                  <span className="tabular-nums text-[var(--text-primary)]">{card.progress}%</span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--border)]">
                  <div
                    className="motion-scale-x h-full rounded-full bg-[var(--accent-gold)]"
                    style={{ width: `${card.progress}%` }}
                  />
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3 text-[11px] text-[var(--text-secondary)]">
                <span className="truncate">{card.meta}</span>
                <span className="hidden shrink-0 sm:inline">{card.footer}</span>
                <ArrowUpRight
                  className="h-3.5 w-3.5 shrink-0 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </div>
            </article>
          ))}
          <Link
            href="/#quote"
            className="group flex flex-col justify-between gap-4 rounded-xl border border-dashed border-[var(--border)] bg-[var(--panel)] p-5 transition-[transform,border-color] duration-300 ease-out hover:-translate-y-1 hover:border-[var(--accent-gold)] sm:col-span-2 lg:col-span-3"
          >
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--accent-gold-text)]">Planning a shipment?</p>
              <h3 className="mt-2 text-lg font-semibold tracking-tight text-[var(--text-primary)]">Get a firm lane quote</h3>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">Mersin and UAE corridors priced side by side, with export paperwork and customs guidance included.</p>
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
