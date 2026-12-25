'use client';

import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import SectionDecor from '@/components/landing/SectionDecor';
import {
  getLandingEstimatorDisplay,
  getQuotePrefillProvince,
  getSelectedEstimatorDestinationId,
} from '@/lib/landing-estimator-display';
import { derivePublicRateEstimateState } from '@/lib/public-rate-estimate';
import { trackEvent } from '@/lib/analytics';

const origins = [
  { id: 'ca-east', name: 'East Coast (NY / NJ / PA)', stateCode: 'NJ' },
  { id: 'ca-west', name: 'West Coast (CA / WA)', stateCode: 'CA' },
  { id: 'canada', name: 'Canada (Toronto / Montreal)', stateCode: null },
  { id: 'tx', name: 'South (TX / FL)', stateCode: 'TX' },
];

const destinations = [
  { id: 'kbl', name: 'Kabul via Mersin', province: 'Kabul', price: 4500, time: '35–45d' },
  { id: 'hrt', name: 'Herat via UAE', province: 'Herat', price: 4200, time: '30–40d' },
  { id: 'kdh', name: 'Kandahar via UAE', province: 'Kandahar', price: 4400, time: '30–42d' },
  { id: 'mez', name: 'Mazar-i-Sharif via Mersin', province: 'Mazar-i-Sharif', price: 4600, time: '38–48d' },
];

const vehicleTypes = [
  { id: 'sedan', name: 'Sedan', multiplier: 1 },
  { id: 'suv', name: 'SUV / Truck', multiplier: 1.25 },
  { id: 'van', name: 'Van / Cargo', multiplier: 1.5 },
];

export default function PublicRateCalculatorSection() {
  const [origin, setOrigin] = useState(origins[0]);
  const [dest, setDest] = useState(destinations[0]);
  const [vType, setVType] = useState(vehicleTypes[1]);
  const [customDestinationProvince, setCustomDestinationProvince] = useState<string | null>(null);

  // Corridors without an origin state are priced directly by dispatch, so no
  // rate lookup runs for them. The fetch state is tagged with the origin it
  // belongs to and the displayed status is derived: a result for another
  // origin reads as "loading", so switching origins never shows a stale rate.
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
      // Yield first so the abort/unavailable update is not applied
      // synchronously from within the effect's timeout callback.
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
        const matchingDestination = destinations.find(
          (item) => item.province === detail.destinationProvince,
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

  const handleRequestQuote = () => {
    trackEvent('calculator_quote_request', {
      origin: origin.name,
      destination: getQuotePrefillProvince(customDestinationProvince, dest.province),
      vehicleClass: vType.name,
      estimateAvailable: basePrice !== null,
    });
    window.dispatchEvent(
      new CustomEvent('jacxi:prefill-quote', {
        detail: {
          pickupLocation: origin.name,
          destinationProvince: getQuotePrefillProvince(
            customDestinationProvince,
            dest.province,
          ),
          vehicleClass: vType.name,
        },
      }),
    );
    document.getElementById('quote')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section id="calculator" className="relative overflow-hidden border-t border-[var(--border)] bg-[var(--panel)] py-20 sm:py-24 scroll-mt-16">
      <SectionDecor variant="plus" className="right-0 top-0 h-28 w-64 opacity-30" />
      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--accent-gold-text)]">
            Rate estimator
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-[-0.025em] text-[var(--text-primary)] sm:text-4xl">
            Instant lane pricing.
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
            Estimates use active origin rate tables where available. Request a firm quote to lock exact pickup and vehicle details.
          </p>
        </div>

        <div className="mt-10 grid gap-8 lg:grid-cols-[1.35fr_1fr] lg:items-start">
          <div className="space-y-7">
            <div>
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                1. Origin zone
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
                      className={`flex min-h-[46px] items-center rounded-lg border px-4 py-2.5 text-left text-sm font-medium transition-colors ${
                        selected
                          ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--panel)]'
                          : 'border-[var(--border)] bg-[var(--panel)] text-[var(--text-primary)] hover:border-[var(--text-primary)]/30 hover:bg-[var(--background)]'
                      }`}
                    >
                      {o.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                2. Destination route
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
                      className={`flex min-h-[46px] items-center justify-between gap-2 rounded-lg border px-4 py-2.5 text-left text-sm font-medium transition-colors ${
                        selected
                          ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--panel)]'
                          : 'border-[var(--border)] bg-[var(--panel)] text-[var(--text-primary)] hover:border-[var(--text-primary)]/30 hover:bg-[var(--background)]'
                      }`}
                    >
                      <span>{d.name}</span>
                      <span
                        className={`text-xs tabular-nums ${
                          selected ? 'text-white/75' : 'text-[var(--text-secondary)]'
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
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                3. Vehicle class
              </p>
              <div className="grid grid-cols-3 gap-2.5">
                {vehicleTypes.map((v) => {
                  const selected = vType.id === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setVType(v)}
                      aria-pressed={selected}
                      className={`flex min-h-[44px] items-center justify-center rounded-lg border px-3 py-2 text-center text-sm font-medium transition-colors ${
                        selected
                          ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--panel)]'
                          : 'border-[var(--border)] bg-[var(--panel)] text-[var(--text-primary)] hover:border-[var(--text-primary)]/30 hover:bg-[var(--background)]'
                      }`}
                    >
                      {v.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)] p-6 sm:p-7">
            {customDestinationProvince && (
              <p className="mb-4 rounded-lg border border-[var(--border)] bg-[var(--panel)] px-3 py-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                {customDestinationProvince} requires dispatch verification. No lane price is invented for this province.
              </p>
            )}
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Estimated subtotal
            </p>

            <div className="mt-3 flex items-baseline text-[var(--text-primary)]" role="status">
              {rateStatus === 'loading' ? (
                <span
                  className="inline-block h-11 w-40 animate-pulse rounded-lg bg-[var(--border)]"
                  role="progressbar"
                  aria-label="Checking current origin pricing"
                />
              ) : basePrice === null ? (
                <span className="text-3xl font-semibold tracking-tight">Price on request</span>
              ) : (
                <span className="text-4xl font-semibold tracking-tight tabular-nums sm:text-5xl">
                  ${basePrice.toLocaleString()}
                </span>
              )}
            </div>

            <dl className="mt-6 space-y-3 border-t border-[var(--border)] pt-5 text-sm">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-[var(--text-secondary)]">Origin transport</dt>
                <dd className="font-medium text-[var(--text-primary)] tabular-nums">
                  {estimatorDisplay.originTransport ??
                    (currentOriginRate === null
                      ? 'Custom quote'
                      : `$${(currentOriginRate * vType.multiplier).toLocaleString()}`)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-[var(--text-secondary)]">Ocean & export transit</dt>
                <dd className="font-medium text-[var(--text-primary)] tabular-nums">
                  {estimatorDisplay.oceanAndExport ??
                    (currentOriginRate === null
                      ? 'Included in firm quote'
                      : `$${(dest.price * vType.multiplier).toLocaleString()}`)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-[var(--text-secondary)]">Est. transit</dt>
                <dd className="font-medium text-[var(--text-primary)] tabular-nums">
                  {estimatorDisplay.transit ?? dest.time}
                </dd>
              </div>
            </dl>

            <p className="mt-5 text-xs leading-relaxed text-[var(--text-secondary)]" role="status">
              {estimatorDisplay.status}
              {rateStatus === 'loading' && 'Checking current origin pricing…'}
              {!estimatorDisplay.status && rateStatus === 'available' && 'Based on active origin pricing; destination transit is an estimate.'}
              {!estimatorDisplay.status && rateStatus === 'unavailable' && 'This corridor is priced directly by dispatch. Click below to pre-fill your quote.'}
            </p>

            <button
              type="button"
              onClick={handleRequestQuote}
              className="mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[var(--text-primary)] px-5 text-sm font-medium text-[var(--panel)] transition-colors hover:bg-[var(--text-primary)]"
            >
              <span>Request exact quote</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
