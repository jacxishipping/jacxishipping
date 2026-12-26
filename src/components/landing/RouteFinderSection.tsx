'use client';

import { useEffect, useState } from 'react';
import { ArrowRight, CircleHelp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Reveal from '@/components/landing/Reveal';
import SectionHeading from '@/components/landing/SectionHeading';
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
    <section id="route-finder" className="border-t border-[var(--border)] bg-[var(--panel)] py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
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

        <div className="mt-10 grid gap-6 lg:grid-cols-[1fr_0.75fr]">
          <Reveal>
            <div className="grid gap-4 rounded-2xl border border-[var(--border)] bg-[var(--background)] p-5 sm:grid-cols-2 sm:p-6">
              <label className="text-sm font-medium text-[var(--text-primary)]">
                {t('landing.routeFinder.provinceLabel', 'Destination province')}
                <select
                  value={province}
                  onChange={(event) => setProvince(event.target.value)}
                  className="mt-2 min-h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--panel)] px-3 text-sm text-[var(--text-primary)]"
                >
                  {LANDING_DESTINATIONS.map((item) => (
                    <option key={item.province} value={item.province}>
                      {item.province}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-sm font-medium text-[var(--text-primary)]">
                {t('landing.routeFinder.vehicleLabel', 'Vehicle class')}
                <select
                  value={vehicleClass}
                  onChange={(event) =>
                    setVehicleClass(event.target.value as (typeof vehicleClasses)[number])
                  }
                  className="mt-2 min-h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--panel)] px-3 text-sm text-[var(--text-primary)]"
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
            <div
              className="flex h-full flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--panel)] p-5 sm:p-6"
              role="status"
              aria-live="polite"
            >
              <div>
                <CircleHelp className="h-5 w-5 text-[var(--accent-gold-text)]" aria-hidden="true" />
                <h3 className="mt-3 text-xl font-semibold text-[var(--text-primary)]">{displayTitle}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">{displaySummary}</p>
              </div>
              <div className="mt-6 grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={openCalculator}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[var(--border)] px-4 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--background)]"
                >
                  <span>{t('landing.routeFinder.openEstimator', 'Open estimator')}</span>
                  <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={prefillQuote}
                  className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[var(--text-primary)] px-4 text-sm font-semibold text-[var(--panel)] transition-opacity hover:opacity-90"
                >
                  {t('landing.routeFinder.prefillQuote', 'Prefill a quote')}
                </button>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
