'use client';

import { useTranslation } from 'react-i18next';
import HeroTrackingForm from '@/components/sections/home/HeroTrackingForm';
import HeroLaneCard from '@/components/landing/HeroLaneCard';
import LandingAtmosphere from '@/components/landing/LandingAtmosphere';
import Reveal from '@/components/landing/Reveal';
import SectionHeading from '@/components/landing/SectionHeading';

export default function LiveLaneSection() {
  const { t } = useTranslation();

  return (
    <section className="relative overflow-hidden border-b border-[var(--border)] bg-[var(--background)] py-20 sm:py-24">
      <LandingAtmosphere position="center-end" />
      <div className="relative z-10 mx-auto grid max-w-6xl gap-12 px-4 sm:px-6 lg:grid-cols-[0.88fr_1.12fr] lg:items-center lg:gap-16 lg:px-8">
        <Reveal>
          <SectionHeading
            eyebrow={t('landing.trackingPreview.eyebrow', 'Shipment tracking')}
            title={t('landing.trackingPreview.title', 'Follow every milestone from pickup to handover.')}
            description={t(
              'landing.trackingPreview.body',
              'Each stage is recorded in our portal and public lookup so you always know where your vehicle stands and what happens next.',
            )}
          />

          <div className="mt-8 border-t border-[var(--border)] pt-6">
            <p className="mb-3 text-xs font-medium text-[var(--text-secondary)]">
              {t('landing.trackingPreview.prompt', 'Already shipping with JACXI? Look up your container or VIN.')}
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
