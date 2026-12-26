'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import LandingAtmosphere from '@/components/landing/LandingAtmosphere';
import Reveal from '@/components/landing/Reveal';
import SectionHeading from '@/components/landing/SectionHeading';
import SpotlightCard from '@/components/landing/SpotlightCard';
import {
  getLandingEstimatorDisplay,
  getQuotePrefillProvince,
  getSelectedEstimatorDestinationId,
} from '@/lib/landing-estimator-display';
import { derivePublicRateEstimateState } from '@/lib/public-rate-estimate';
import { trackEvent } from '@/lib/analytics';

const origins = [
  { id: 'us-east', fallbackName: 'East Coast (NY / NJ / PA)', stateCode: 'NJ' },
  { id: 'us-west', fallbackName: 'West Coast (CA / WA)', stateCode: 'CA' },
  { id: 'canada', fallbackName: 'Canada (Toronto / Montreal)', stateCode: null },
  { id: 'us-south', fallbackName: 'South (TX / FL)', stateCode: 'TX' },
] as const;

// Canonical corridor alignment matching src/lib/landing-data.ts
const destinations = [
  {
    id: 'hrt',
    fallbackName: 'Herat via Mersin',
    province: 'Herat',
    aliases: ['herat'],
    price: 4200,
    time: '35–45d',
  },
  {
    id: 'kbl',
    fallbackName: 'Kabul via UAE',
    province: 'Kabul',
    aliases: ['kabul'],
    price: 4500,
    time: '30–40d',
  },
  {
    id: 'kdh',
    fallbackName: 'Kandahar via UAE',
    province: 'Kandahar',
    aliases: ['kandahar'],
    price: 4400,
    time: '30–40d',
  },
  {
    id: 'mez',
    fallbackName: 'Mazar-i-Sharif via Mersin',
    province: 'Balkh',
    aliases: ['balkh', 'mazar-i-sharif'],
    price: 4600,
    time: '35–45d',
  },
] as const;

const vehicleTypes = [
  { id: 'sedan', name: 'Sedan', multiplier: 1 },
  { id: 'suv', name: 'SUV / Truck', multiplier: 1.25 },
  { id: 'van', name: 'Van / Cargo', multiplier: 1.5 },
] as const;

export default function PublicRateCalculatorSection() {
  const { t } = useTranslation();
  const [origin, setOrigin] = useState<(typeof origins)[number]>(origins[0]);
  const [dest, setDest] = useState<(typeof destinations)[number]>(destinations[0]);
  const [vType, setVType] = useState<(typeof vehicleTypes)[number]>(vehicleTypes[1]);
  const [customDestinationProvince, setCustomDestinationProvince] = useState<string | null>(null);

  const [rateFetch, setRateFetch] = useState<{
    originState: string | null;
    rate: number | null;
    status: 'loading' | 'available' | 'unavailable';
  }>({ originState: origins[0].stateCode, rate: null, status: 'loading' });

  useEffect(() => {
    if (!origin.stateCode) return;

    const stateCode = origin.stateCode;
    const controller = new AbortController();
    const timeout = setTimeout(() => {
      controller.abort();
      queueMicrotask(() =>
        setRateFetch({ originState: stateCode, rate: null, status: 'unavailable' })
      );
    }, 10000);

    fetch(`/api/public/shipping-rate-estimate?originState=${origin.stateCode}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('Rate unavailable');
        return response.json();
      })
      .then((data) => {
        const rate = data?.estimate?.averageBaseRate;
        if (typeof rate !== 'number' || rate <= 0) throw new Error('Rate unavailable');
        setRateFetch({ originState: stateCode, rate, status: 'available' });
      })
      .catch((error: unknown) => {
        if ((error as { name?: string }).name !== 'AbortError') {
          setRateFetch({ originState: stateCode, rate: null, status: 'unavailable' });
        }
      });

    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [origin.stateCode]);

  useEffect(() => {
    const handleEstimatorPrefill = (event: Event) => {
      const detail = (event as CustomEvent<{
        destinationProvince?: string;
        vehicleClass?: string;
      }>).detail;
      if (!detail) return;

      if (detail.destinationProvince) {
        const normalized = detail.destinationProvince.trim().toLowerCase();
        const matchingDestination = destinations.find(
          (item) =>
            item.province.toLowerCase() === normalized ||
            item.aliases.some((alias) => alias === normalized),
        );
        if (matchingDestination) {
          setDest(matchingDestination);
          setCustomDestinationProvince(null);
        } else {
          setCustomDestinationProvince(detail.destinationProvince);
        }
      }

      if (detail.vehicleClass) {
        const matchingVehicle = vehicleTypes.find(
          (item) => item.name === detail.vehicleClass,
        );
        if (matchingVehicle) setVType(matchingVehicle);
      }
    };

    window.addEventListener('jacxi:prefill-estimator', handleEstimatorPrefill);
    return () =>
      window.removeEventListener('jacxi:prefill-estimator', handleEstimatorPrefill);
  }, []);

  const currentOriginRate =
    rateFetch.originState === origin.stateCode && rateFetch.status === 'available'
      ? rateFetch.rate
      : null;
  const estimateState = derivePublicRateEstimateState({
    fetchOriginState: rateFetch.originState,
    selectedOriginState: origin.stateCode,
    fetchStatus: origin.stateCode ? rateFetch.status : 'unavailable',
    averageBaseRate: currentOriginRate,
    destinationPrice: dest.price,
    vehicleMultiplier: vType.multiplier,
  });
  const rateStatus = customDestinationProvince
    ? 'unavailable'
    : estimateState.status;
  const basePrice =
    customDestinationProvince === null ? estimateState.basePrice : null;
  const estimatorDisplay = getLandingEstimatorDisplay(
    customDestinationProvince !== null,
  );

  const selectedOriginLabel = t(`landing.calculator.origins.${origin.id}`, origin.fallbackName);

  const handleRequestQuote = () => {
    const targetProvince = getQuotePrefillProvince(customDestinationProvince, dest.province);
    trackEvent('calculator_quote_request', {
      origin: origin.fallbackName,
      destination: targetProvince,
      vehicleClass: vType.name,
      estimateAvailable: basePrice !== null,
    });
    window.dispatchEvent(
      new CustomEvent('jacxi:prefill-quote', {
        detail: {
          pickupLocation: selectedOriginLabel,
          destinationProvince: targetProvince,
          vehicleClass: vType.name,
        },
      }),
    );
    document.getElementById('quote')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section
      id="calculator"
      className="relative overflow-hidden border-b border-[var(--border)] bg-[var(--background)] py-20 sm:py-24 scroll-mt-16"
    >
      <LandingAtmosphere position="top-end" />
      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow={t('landing.calculator.eyebrow', 'Rate estimator')}
          title={t('landing.calculator.title', 'Instant lane pricing.')}
          description={t(
            'landing.calculator.description',
            'Estimates use active origin rate tables where available. Request a firm quote to lock exact pickup and vehicle details.',
          )}
        />

        <div className="mt-10 grid gap-8 lg:grid-cols-[1.35fr_1fr] lg:items-start">
          <Reveal>
            <div className="space-y-7 rounded-3xl border border-[var(--border)] bg-[var(--panel)]/85 p-6 backdrop-blur-md sm:p-7">
            <div>
              <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-secondary)]">
                {t('landing.calculator.stepOrigin', '1. Origin zone')}
              </p>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {origins.map((o) => {
                  const selected = origin.id === o.id;
                  return (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => setOrigin(o)}
                      aria-pressed={selected}
                      className={`flex min-h-[46px] items-center justify-between gap-2 rounded-full border px-4 py-2.5 text-start text-sm font-medium transition-all duration-200 active:scale-[0.98] ${
                        selected
                          ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--panel)]'
                          : 'border-[var(--border)] bg-[var(--background)]/80 text-[var(--text-primary)] hover:border-[rgba(var(--accent-gold-rgb),0.45)] hover:bg-[var(--panel)]'
                      }`}
                    >
                      <span>{t(`landing.calculator.origins.${o.id}`, o.fallbackName)}</span>
                      {selected && (
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-gold)]"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-secondary)]">
                {t('landing.calculator.stepDestination', '2. Destination route')}
              </p>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {destinations.map((d) => {
                  const selected =
                    getSelectedEstimatorDestinationId(customDestinationProvince, dest.id) === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        setDest(d);
                        setCustomDestinationProvince(null);
                      }}
                      aria-pressed={selected}
                      className={`flex min-h-[46px] items-center justify-between gap-2 rounded-full border px-4 py-2.5 text-start text-sm font-medium transition-all duration-200 active:scale-[0.98] ${
                        selected
                          ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--panel)]'
                          : 'border-[var(--border)] bg-[var(--background)]/80 text-[var(--text-primary)] hover:border-[rgba(var(--accent-gold-rgb),0.45)] hover:bg-[var(--panel)]'
                      }`}
                    >
                      <span className="truncate">{t(`landing.calculator.destinations.${d.id}`, d.fallbackName)}</span>
                      <span
                        className={`shrink-0 font-mono text-xs tabular-nums ${
                          selected ? 'text-[var(--panel)]/75' : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {d.time}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-secondary)]">
                {t('landing.calculator.stepVehicle', '3. Vehicle class')}
              </p>
              <div className="grid grid-cols-3 gap-1.5 rounded-full border border-[var(--border)] bg-[var(--background)]/85 p-1">
                {vehicleTypes.map((v) => {
                  const selected = vType.id === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setVType(v)}
                      aria-pressed={selected}
                      className={`relative flex min-h-[40px] items-center justify-center rounded-full px-3 py-2 text-center text-xs font-semibold transition-colors duration-200 active:scale-[0.98] sm:text-sm ${
                        selected
                          ? 'text-[var(--panel)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {selected && (
                        <motion.span
                          layoutId="calc-vehicle-pill"
                          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                          className="absolute inset-0 rounded-full bg-[var(--text-primary)]"
                          aria-hidden="true"
                        />
                      )}
                      <span className="relative z-10">{v.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          </Reveal>

          <Reveal delay={100}>
          <SpotlightCard className="card-interactive rounded-3xl border border-[rgba(var(--accent-gold-rgb),0.35)] bg-[var(--panel)]/90 p-6 backdrop-blur-md sm:p-7">
            {customDestinationProvince && (
              <p className="mb-4 rounded-2xl border border-[var(--border)] bg-[var(--background)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                {t('landing.calculator.customProvinceNotice', {
                  province: customDestinationProvince,
                  defaultValue: `${customDestinationProvince} requires dispatch verification. No lane price is invented for this province.`,
                })}
              </p>
            )}
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-gold-text)]">
              {t('landing.calculator.estimatedSubtotal', 'Estimated subtotal')}
            </p>

            <div className="mt-3 flex min-h-[48px] items-baseline text-[var(--text-primary)]" role="status">
              <AnimatePresence mode="wait" initial={false}>
                {rateStatus === 'loading' ? (
                  <motion.span
                    key="loading"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.16 }}
                    className="inline-block h-11 w-40 animate-pulse rounded-full bg-[var(--border)]"
                    role="progressbar"
                    aria-label={t('landing.calculator.checkingPricing', 'Checking current origin pricing…')}
                  />
                ) : basePrice === null ? (
                  <motion.span
                    key="on-request"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    className="text-3xl font-semibold tracking-tight"
                  >
                    {t('landing.calculator.priceOnRequest', 'Price on request')}
                  </motion.span>
                ) : (
                  <motion.span
                    key={`price-${basePrice}`}
                    initial={{ opacity: 0, y: 8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -8, scale: 0.98 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="text-4xl font-semibold tracking-[-0.03em] tabular-nums sm:text-5xl"
                  >
                    ${basePrice.toLocaleString()}
                  </motion.span>
                )}
              </AnimatePresence>
            </div>

            <dl className="mt-6 space-y-3 border-t border-[var(--border)] pt-5 text-sm">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-[var(--text-secondary)]">
                  {t('landing.calculator.originTransport', 'Origin transport')}
                </dt>
                <dd className="font-medium text-[var(--text-primary)] tabular-nums">
                  {estimatorDisplay.originTransport ??
                    (currentOriginRate === null
                      ? t('landing.calculator.customQuote', 'Custom quote')
                      : `$${(currentOriginRate * vType.multiplier).toLocaleString()}`)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-[var(--text-secondary)]">
                  {t('landing.calculator.oceanAndExport', 'Ocean & export transit')}
                </dt>
                <dd className="font-medium text-[var(--text-primary)] tabular-nums">
                  {estimatorDisplay.oceanAndExport ??
                    (currentOriginRate === null
                      ? t('landing.calculator.includedInFirmQuote', 'Included in firm quote')
                      : `$${(dest.price * vType.multiplier).toLocaleString()}`)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-[var(--text-secondary)]">
                  {t('landing.calculator.estTransit', 'Est. transit')}
                </dt>
                <dd className="font-medium text-[var(--text-primary)] tabular-nums">
                  {estimatorDisplay.transit ?? dest.time}
                </dd>
              </div>
            </dl>

            <p className="mt-5 text-xs leading-relaxed text-[var(--text-secondary)]" role="status">
              {estimatorDisplay.status}
              {rateStatus === 'loading' &&
                t('landing.calculator.checkingPricing', 'Checking current origin pricing…')}
              {!estimatorDisplay.status &&
                rateStatus === 'available' &&
                t(
                  'landing.calculator.availableNote',
                  'Based on active origin pricing; destination transit is an estimate.',
                )}
              {!estimatorDisplay.status &&
                rateStatus === 'unavailable' &&
                t(
                  'landing.calculator.unavailableNote',
                  'This corridor is priced directly by dispatch. Click below to pre-fill your quote.',
                )}
            </p>

            <button
              type="button"
              onClick={handleRequestQuote}
              className="btn-gold-sheen group mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[var(--accent-gold)] px-6 text-sm font-semibold text-[var(--accent-gold-foreground)]"
            >
              <span>{t('landing.calculator.requestExactQuote', 'Request exact quote')}</span>
              <ArrowRight
                className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
                aria-hidden="true"
              />
            </button>
          </SpotlightCard>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
