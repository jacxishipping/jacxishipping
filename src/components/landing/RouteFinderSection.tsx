'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Compass } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import LandingAtmosphere from '@/components/landing/LandingAtmosphere';
import Reveal from '@/components/landing/Reveal';
import SectionHeading from '@/components/landing/SectionHeading';
import SpotlightCard from '@/components/landing/SpotlightCard';
import { trackEvent } from '@/lib/analytics';
import {
  getLandingDestinationByProvince,
  LANDING_CORRIDORS,
  LANDING_DESTINATIONS,
  type LandingCorridor,
} from '@/lib/landing-data';

export interface LandingCorridorRecommendation {
  corridorId: LandingCorridor['id'] | null;
  title: string;
  summary: string;
}

export interface LandingEstimatorPrefill {
  destinationProvince: string;
  vehicleClass: string;
}

export function getLandingEstimatorPrefill(
  destinationProvince: string,
  vehicleClass: string,
): LandingEstimatorPrefill {
  return { destinationProvince, vehicleClass };
}

export function recommendLandingCorridor(
  destinationProvince: string,
  vehicleClass: string,
): LandingCorridorRecommendation {
  const destination = getLandingDestinationByProvince(destinationProvince);
  if (!destination) {
    return {
      corridorId: null,
      title: 'Dispatch review recommended',
      summary: 'No corridor is guessed for this province. Request a quote for dispatch verification.',
    };
  }

  const corridor = LANDING_CORRIDORS.find((item) => item.id === destination.primaryCorridor);
  if (!corridor) {
    return {
      corridorId: null,
      title: 'Dispatch review recommended',
      summary: 'No corridor is guessed for this destination. Request a quote for dispatch verification.',
    };
  }

  return {
    corridorId: corridor.id,
    title: corridor.name,
    summary: `Typical planning range: ${destination.transitRange}. Vehicle class: ${vehicleClass}. Final capacity and timing require dispatch verification.`,
  };
}

const vehicleClasses = ['Sedan', 'SUV / Truck', 'Van / Cargo'] as const;

export default function RouteFinderSection() {
  const { t } = useTranslation();
  const [province, setProvince] = useState('Herat');
  const [vehicleClass, setVehicleClass] = useState<(typeof vehicleClasses)[number]>('Sedan');
  const recommendation = recommendLandingCorridor(province, vehicleClass);
  const destination = getLandingDestinationByProvince(province);

  const displayTitle = recommendation.corridorId
    ? t(`landing.routes.corridors.${recommendation.corridorId}.name`, recommendation.title)
    : t('landing.routeFinder.dispatchReviewTitle', recommendation.title);

  const displaySummary = destination && recommendation.corridorId
    ? t('landing.routeFinder.summaryTemplate', {
        transitRange: destination.transitRange,
        vehicleClass,
        defaultValue: recommendation.summary,
      })
    : t('landing.routeFinder.dispatchReviewSummary', recommendation.summary);

  useEffect(() => {
    trackEvent('route_finder_selection', {
      province,
      vehicleClass,
      corridor: recommendation.corridorId || 'dispatch-review',
    });
  }, [province, vehicleClass, recommendation.corridorId]);

  const prefillQuote = () => {
    window.dispatchEvent(
      new CustomEvent('jacxi:prefill-quote', {
        detail: {
          pickupLocation: '',
          destinationProvince: province,
          vehicleClass,
        },
      }),
    );
    document.getElementById('quote')?.scrollIntoView({ behavior: 'smooth' });
  };

  const openCalculator = () => {
    window.dispatchEvent(
      new CustomEvent('jacxi:prefill-estimator', {
        detail: getLandingEstimatorPrefill(province, vehicleClass),
      }),
    );
    document.getElementById('calculator')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section
      id="route-finder"
      className="relative overflow-hidden border-b border-[var(--border)] bg-[var(--background)] py-20 sm:py-24"
    >
      <LandingAtmosphere position="top-start" />
      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <SectionHeading
            eyebrow={t('landing.routeFinder.eyebrow', 'Lane finder')}
            title={t('landing.routeFinder.title', 'Find the most practical starting corridor.')}
            description={t(
              'landing.routeFinder.description',
              'Choose a destination province and vehicle class for a planning recommendation. Dispatch confirms the final lane.',
            )}
          />
        </Reveal>

        <div className="mt-10 grid gap-6 lg:grid-cols-[1fr_0.85fr]">
          <Reveal>
            <div className="grid h-full gap-5 rounded-3xl border border-[var(--border)] bg-[var(--panel)]/85 p-6 backdrop-blur-md sm:grid-cols-2 sm:p-7">
              <label className="flex flex-col justify-center text-xs font-semibold uppercase tracking-[0.16em] text-[var(--text-secondary)]">
                <span>{t('landing.routeFinder.provinceLabel', 'Destination province')}</span>
                <select
                  value={province}
                  onChange={(event) => setProvince(event.target.value)}
                  className="mt-3 h-12 w-full rounded-full border border-[var(--border)] bg-[var(--background)]/90 px-4 text-sm font-medium text-[var(--text-primary)] outline-none transition-colors focus:border-[var(--accent-gold)] focus:ring-2 focus:ring-[#D4AF37]/25"
                >
                  {LANDING_DESTINATIONS.map((item) => (
                    <option key={item.province} value={item.province}>
                      {item.province}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col justify-center text-xs font-semibold uppercase tracking-[0.16em] text-[var(--text-secondary)]">
                <span>{t('landing.routeFinder.vehicleLabel', 'Vehicle class')}</span>
                <select
                  value={vehicleClass}
                  onChange={(event) =>
                    setVehicleClass(event.target.value as (typeof vehicleClasses)[number])
                  }
                  className="mt-3 h-12 w-full rounded-full border border-[var(--border)] bg-[var(--background)]/90 px-4 text-sm font-medium text-[var(--text-primary)] outline-none transition-colors focus:border-[var(--accent-gold)] focus:ring-2 focus:ring-[#D4AF37]/25"
                >
                  {vehicleClasses.map((vehicle) => (
                    <option key={vehicle} value={vehicle}>
                      {vehicle}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </Reveal>

          <Reveal delay={80}>
            <SpotlightCard
              className="card-interactive flex h-full flex-col justify-between rounded-3xl border border-[rgba(var(--accent-gold-rgb),0.35)] bg-[var(--panel)]/90 p-6 backdrop-blur-md sm:p-7"
              role="status"
              aria-live="polite"
            >
              <div>
                <div className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-gold-text)]">
                  <motion.span
                    key={province}
                    initial={{ rotate: -45, opacity: 0.6 }}
                    animate={{ rotate: 0, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                    className="inline-flex"
                  >
                    <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </motion.span>
                  <span>{province}</span>
                </div>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={`${province}-${vehicleClass}`}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <h3 className="mt-3 text-2xl font-semibold tracking-[-0.03em] text-[var(--text-primary)]">
                      {displayTitle}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                      {displaySummary}
                    </p>
                  </motion.div>
                </AnimatePresence>
              </div>
              <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
                <button
                  type="button"
                  onClick={prefillQuote}
                  className="btn-gold-sheen group inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-[var(--accent-gold)] px-5 text-sm font-semibold text-[var(--accent-gold-foreground)]"
                >
                  <span>{t('landing.routeFinder.prefillQuote', 'Prefill a quote')}</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
                    aria-hidden="true"
                  />
                </button>
                <button
                  type="button"
                  onClick={openCalculator}
                  className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full border border-[var(--border)] bg-[var(--background)]/80 px-5 text-sm font-semibold text-[var(--text-primary)] transition-all duration-200 hover:border-[rgba(var(--accent-gold-rgb),0.5)] hover:bg-[var(--panel)] active:scale-[0.98]"
                >
                  <span>{t('landing.routeFinder.openEstimator', 'Open estimator')}</span>
                </button>
              </div>
            </SpotlightCard>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
