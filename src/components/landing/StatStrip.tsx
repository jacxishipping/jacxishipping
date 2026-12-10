import Link from 'next/link';
import Reveal from '@/components/landing/Reveal';
import SectionDecor from '@/components/landing/SectionDecor';

const stats = [
  { value: '12K+', label: 'Vehicles shipped', href: '/#route' },
  { value: '34', label: 'Afghan provinces covered', href: '/#route' },
  { value: '2', label: 'Shipping corridors', href: '/#route' },
  { value: '30–45', label: 'Days average transit', href: '/#process' },
];

export default function StatStrip() {
  return (
    <section
      aria-label="JACXI at a glance"
      className="relative overflow-hidden border-b border-[var(--border)] bg-[var(--panel)]"
    >
      <SectionDecor variant="grid" className="right-0 top-0 h-44 w-44 opacity-30" />
      <ul className="relative z-10 mx-auto grid max-w-6xl grid-cols-2 px-4 sm:px-6 lg:grid-cols-4 lg:px-8">
        {stats.map((stat, index) => (
          <li
            key={stat.label}
            className={`border-[var(--border)] ${index % 2 === 1 ? 'border-l' : ''} ${
              index > 1 ? 'border-t lg:border-t-0' : ''
            } ${index > 0 ? 'lg:border-l' : ''}`}
          >
            <Reveal delay={index * 70} className="h-full">
              <Link
                href={stat.href}
                className="group flex h-full flex-col justify-between gap-3 px-5 py-7 transition-transform duration-300 ease-out hover:-translate-y-0.5 sm:px-7 sm:py-8"
              >
                <span className="text-3xl font-semibold tracking-[-0.03em] text-[var(--text-primary)] tabular-nums transition-colors duration-300 group-hover:text-[var(--accent-gold-text)] sm:text-4xl">
                  {stat.value}
                </span>
                <span className="flex items-center justify-between gap-2 text-xs font-medium text-[var(--text-secondary)]">
                  {stat.label}
                  <span
                    className="text-[var(--accent-gold-text)] opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                    aria-hidden="true"
                  >
                    →
                  </span>
                </span>
              </Link>
            </Reveal>
          </li>
        ))}
      </ul>
    </section>
  );
}
