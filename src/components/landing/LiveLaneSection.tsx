import HeroTrackingForm from '@/components/sections/home/HeroTrackingForm';
import HeroLaneCard from '@/components/landing/HeroLaneCard';
import Reveal from '@/components/landing/Reveal';
import SectionDecor from '@/components/landing/SectionDecor';

export default function LiveLaneSection() {
  return (
    <section className="relative overflow-hidden border-b border-[var(--border)] bg-[var(--background)] py-16 sm:py-20">
      <SectionDecor variant="arc" className="-left-16 bottom-0 h-80 w-80 opacity-40" />
      <div className="relative z-10 mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-[0.85fr_1.15fr] lg:items-center lg:gap-16 lg:px-8">
        <Reveal>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--accent-gold-text)]">
            Shipment tracking
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-[var(--text-primary)] sm:text-4xl">
            Watch a shipment move.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-[var(--text-secondary)]">
            Every milestone is recorded from pickup to handover, so you always know where the
            vehicle is and what happens next.
          </p>

          <div className="mt-8 border-t border-[var(--border)] pt-6">
            <p className="mb-2.5 text-xs font-medium text-[var(--text-secondary)]">
              Already shipping with JACXI? Track your container.
            </p>
            <HeroTrackingForm />
          </div>
        </Reveal>

        <Reveal delay={120}>
          <HeroLaneCard />
        </Reveal>
      </div>
    </section>
  );
}
