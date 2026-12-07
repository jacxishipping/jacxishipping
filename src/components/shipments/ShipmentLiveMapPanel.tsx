'use client';

import React, { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { StatusBadge } from '@/components/design-system';
import type { Shipment } from '@/components/shipments/shipment-detail-types';
import {
  buildMaritimeRoute,
  generateVesselAISTelemetry,
  type SeaRouteAnalysis,
  type VesselAISTelemetry,
} from '@/lib/maritime/sea-routes';

function formatShortDate(value: Date | string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
}

// Dynamically import LiveSeaRouteMap to avoid SSR issues with Leaflet
const LiveSeaRouteMap = dynamic(
  () => import('@/components/dashboard/LiveSeaRouteMap').then((mod) => mod.LiveSeaRouteMap),
  {
    ssr: false,
    loading: () => (
      <div 
        className="flex h-[450px] w-full items-center justify-center rounded-2xl border"
        style={{
          backgroundColor: 'var(--panel)',
          borderColor: 'var(--border)',
          color: 'var(--text-secondary)',
        }}
      >
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--accent-gold)] border-t-transparent" />
          <p className="text-sm font-medium">Loading map</p>
        </div>
      </div>
    ),
  }
);

interface ShipmentLiveMapPanelProps {
  shipment: Shipment;
  className?: string;
  isExpandedView?: boolean;
}

export type MapPanelMode = 'ais-radar' | 'weather-telemetry' | 'multimodal';

export default function ShipmentLiveMapPanel({
  shipment,
  className = '',
}: ShipmentLiveMapPanelProps) {
  const [viewMode, setViewMode] = useState<MapPanelMode>('ais-radar');

  const hasContainer = Boolean(shipment.containerId || shipment.container);

  // Determine origin, destination, and movement stage
  const originPort = useMemo(() => {
    if (shipment.container?.loadingPort) return shipment.container.loadingPort;
    if (shipment.dispatch?.origin) return shipment.dispatch.origin;
    if (shipment.purchaseLocation) return shipment.purchaseLocation;
    return hasContainer ? 'Port of Newark (USNWK)' : 'Origin Yard / Auction';
  }, [shipment.container?.loadingPort, shipment.dispatch?.origin, shipment.purchaseLocation, hasContainer]);

  const destinationPort = useMemo(() => {
    if (shipment.container?.destinationPort) return shipment.container.destinationPort;
    if (shipment.transit?.destination) return shipment.transit.destination;
    return hasContainer ? 'Port of Jebel Ali (AEJEA)' : 'Destination Port (Pending Container)';
  }, [shipment.container?.destinationPort, shipment.transit?.destination, hasContainer]);

  const vesselName = useMemo(() => {
    if (shipment.container?.vesselName) return shipment.container.vesselName;
    if (hasContainer) return 'MAERSK VOYAGER';
    return 'Pending Container Assignment';
  }, [shipment.container?.vesselName, hasContainer]);

  const voyageNumber = useMemo(() => {
    if (shipment.container?.voyageNumber) return shipment.container.voyageNumber;
    return hasContainer ? 'V-2409W' : 'Unassigned';
  }, [shipment.container?.voyageNumber, hasContainer]);

  const containerNumber = useMemo(() => {
    if (shipment.container?.containerNumber) return shipment.container.containerNumber;
    return 'Unassigned';
  }, [shipment.container?.containerNumber]);

  // Compute calculated progress
  const progressPercent = useMemo(() => {
    if (typeof shipment.container?.progress === 'number' && shipment.container.progress > 0) {
      return Math.min(Math.max(shipment.container.progress, 0), 100);
    }
    if (shipment.status === 'DELIVERED') return 100;
    if (shipment.status === 'RELEASED') return 90;
    if (shipment.status === 'IN_TRANSIT') return 65;
    if (shipment.status === 'DISPATCHING') return 25;
    if (shipment.status === 'ON_HAND') return 10;
    return 15;
  }, [shipment.container?.progress, shipment.status]);

  const departureDate = useMemo(() => {
    return (
      shipment.container?.departureDate ||
      shipment.container?.loadingDate ||
      shipment.createdAt
    );
  }, [shipment.container?.departureDate, shipment.container?.loadingDate, shipment.createdAt]);

  const estimatedArrival = useMemo(() => {
    return (
      shipment.container?.estimatedArrival ||
      shipment.transit?.estimatedDelivery ||
      null
    );
  }, [shipment.container?.estimatedArrival, shipment.transit?.estimatedDelivery]);

  const currentLocationLabel = useMemo(() => {
    if (shipment.container?.currentLocation) {
      return shipment.container.currentLocation;
    }
    if (shipment.status === 'DELIVERED') return 'Delivered at destination';
    if (shipment.status === 'RELEASED') return 'Port of Arrival / Customs Clearance';
    if (shipment.status === 'IN_TRANSIT') return 'En Route - International Waters';
    if (shipment.status === 'DISPATCHING') return 'Inland Transit to Port';
    if (shipment.status === 'ON_HAND') return 'Export Yard (Awaiting Container)';
    return 'Origin Yard / Loading';
  }, [shipment.container?.currentLocation, shipment.status]);

  const activeStage = useMemo<'dispatch' | 'sea' | 'transit' | 'delivered'>(() => {
    if (shipment.status === 'DELIVERED') return 'delivered';
    if (shipment.transitId || shipment.status === 'RELEASED') return 'transit';
    if (shipment.containerId || shipment.status === 'IN_TRANSIT') return 'sea';
    return 'dispatch';
  }, [shipment.status, shipment.transitId, shipment.containerId]);

  // Advanced Maritime Calculation Engine
  const routeAnalysis = useMemo<SeaRouteAnalysis>(() => {
    return buildMaritimeRoute(
      originPort,
      destinationPort,
      progressPercent,
      estimatedArrival ? new Date(estimatedArrival) : undefined
    );
  }, [originPort, destinationPort, progressPercent, estimatedArrival]);

  const aisTelemetry = useMemo<VesselAISTelemetry>(() => {
    return generateVesselAISTelemetry(vesselName, voyageNumber, routeAnalysis);
  }, [vesselName, voyageNumber, routeAnalysis]);

  // Weather Risk Assessment
  const weatherRisk = useMemo(() => {
    const wave = aisTelemetry.weather.waveHeightMeters;
    const wind = aisTelemetry.weather.windSpeedKnots;

    if (wave >= 2.5 || wind >= 28) {
      return {
        level: 'ROUGH',
        badgeColor: 'border-red-500/30 bg-red-500/10 text-red-500',
        label: 'High Swell & Gale Advisory',
        description: 'Vessel tracking active with heavy sea precaution in deepwater corridor',
        beaufort: 'Force 7 (Near Gale)',
      };
    }
    if (wave >= 1.8 || wind >= 20) {
      return {
        level: 'MODERATE',
        badgeColor: 'border-amber-500/30 bg-amber-500/10 text-amber-500',
        label: 'Moderate Sea Swell',
        description: 'Standard oceanic swell within rated container hull parameters',
        beaufort: 'Force 5 (Fresh Breeze)',
      };
    }
    return {
      level: 'CALM',
      badgeColor: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-500',
      label: 'Favorable Fairway',
      description: 'Optimal navigational conditions with minimal wave resistance',
      beaufort: 'Force 3-4 (Gentle Breeze)',
    };
  }, [aisTelemetry.weather.waveHeightMeters, aisTelemetry.weather.windSpeedKnots]);

  const originLabel = shipment.container?.loadingPort || shipment.dispatch?.origin || shipment.purchaseLocation || 'Not set';
  const destinationLabel = shipment.container?.destinationPort || shipment.transit?.destination || shipment.dispatch?.destination || 'Not set';
  const mapModes: Array<{ id: MapPanelMode; label: string }> = [
    { id: 'ais-radar', label: 'Map' },
    { id: 'weather-telemetry', label: 'Weather' },
    { id: 'multimodal', label: 'Route' },
  ];

  return (
    <div className={`flex flex-col gap-6 ${className}`}>
      <section>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {hasContainer ? 'Live map' : 'Location'}
            </h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">{currentLocationLabel}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge status={shipment.status} size="sm" />
            {hasContainer && (
              <div role="tablist" aria-label="Map views" className="flex">
                {mapModes.map((mode) => {
                  const selected = viewMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setViewMode(mode.id)}
                      className={`min-h-9 border-b-2 px-3 text-sm font-medium ${selected ? 'border-[var(--accent-gold)] text-[var(--accent-gold-text)]' : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}
                    >
                      {mode.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
          <div className="min-w-0">
            <dt className="text-xs text-[var(--text-secondary)]">Origin</dt>
            <dd className="mt-0.5 truncate text-sm font-semibold text-[var(--text-primary)]">{originLabel}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-[var(--text-secondary)]">Destination</dt>
            <dd className="mt-0.5 truncate text-sm font-semibold text-[var(--text-primary)]">{destinationLabel}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-[var(--text-secondary)]">Container</dt>
            <dd className="mt-0.5 truncate text-sm font-semibold text-[var(--text-primary)]">{shipment.container?.containerNumber || 'Not assigned'}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-[var(--text-secondary)]">Vessel</dt>
            <dd className="mt-0.5 truncate text-sm font-semibold text-[var(--text-primary)]">{shipment.container?.vesselName || 'Not assigned'}</dd>
          </div>
          {estimatedArrival && (
            <div className="min-w-0">
              <dt className="text-xs text-[var(--text-secondary)]">ETA</dt>
              <dd className="mt-0.5 text-sm font-semibold text-[var(--text-primary)]">{formatShortDate(estimatedArrival)}</dd>
            </div>
          )}
          {hasContainer && (
            <div className="min-w-0">
              <dt className="text-xs text-[var(--text-secondary)]">Remaining</dt>
              <dd className="mt-0.5 text-sm font-semibold text-[var(--text-primary)]">
                {routeAnalysis.distanceRemainingNM > 0 ? `${routeAnalysis.distanceRemainingNM.toLocaleString()} NM` : 'Arrived'}
              </dd>
            </div>
          )}
        </dl>
        {hasContainer && (
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-[var(--background)]">
            <div className="h-full bg-[var(--accent-gold)]" style={{ width: `${progressPercent}%` }} />
          </div>
        )}
      </section>

      {!hasContainer ? (
        <p className="text-sm text-[var(--text-secondary)]">
          The sea map starts after this vehicle is assigned to a container.
          {shipment.dispatch
            ? ` Dispatch ${shipment.dispatch.referenceNumber} is ${shipment.dispatch.status.replace(/_/g, ' ').toLowerCase()}.`
            : ' No dispatch is assigned yet.'}
        </p>
      ) : viewMode === 'ais-radar' ? (
        <div className="overflow-hidden rounded-xl border border-[var(--border)]">
          <LiveSeaRouteMap
            containerNumber={containerNumber}
            originPort={originPort}
            destinationPort={destinationPort}
            vesselName={vesselName}
            voyageNumber={voyageNumber}
            currentProgressPct={progressPercent}
            departureDate={departureDate}
            estimatedArrival={estimatedArrival}
            status={shipment.status}
          />
        </div>
      ) : viewMode === 'weather-telemetry' ? (
        <section>
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">Weather</h3>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">{routeAnalysis.currentZoneName}</p>
          <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
            <div>
              <dt className="text-xs text-[var(--text-secondary)]">Sea</dt>
              <dd className="mt-0.5 text-sm font-semibold text-[var(--text-primary)]">{aisTelemetry.weather.waveHeightMeters} m · {aisTelemetry.weather.seaState}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--text-secondary)]">Wind</dt>
              <dd className="mt-0.5 text-sm font-semibold text-[var(--text-primary)]">{aisTelemetry.weather.windSpeedKnots} kts {aisTelemetry.weather.windDirection}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--text-secondary)]">Speed</dt>
              <dd className="mt-0.5 text-sm font-semibold text-[var(--text-primary)]">{aisTelemetry.speedKnots} kts · {routeAnalysis.vesselHeading.toFixed(0)}°</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--text-secondary)]">Vessel</dt>
              <dd className="mt-0.5 text-sm font-semibold text-[var(--text-primary)]">{aisTelemetry.imoNumber}</dd>
            </div>
          </dl>
          <p className="mt-3 text-sm text-[var(--text-secondary)]">{weatherRisk.label}. {weatherRisk.description}</p>
          <ul className="mt-4 divide-y divide-[var(--border)] border-y border-[var(--border)]">
            {routeAnalysis.waypoints.map((waypoint, index) => {
              const current = index === routeAnalysis.activeWaypointIndex;
              return (
                <li key={waypoint.id} className="flex items-start justify-between gap-4 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium text-[var(--text-primary)]">{waypoint.name}</p>
                    <p className="text-xs text-[var(--text-secondary)]">{waypoint.description || `${waypoint.lat.toFixed(2)}, ${waypoint.lng.toFixed(2)}`}</p>
                  </div>
                  <span className={`shrink-0 text-xs ${current ? 'font-semibold text-[var(--accent-gold-text)]' : 'text-[var(--text-secondary)]'}`}>
                    {current ? 'Current' : waypoint.passed ? 'Passed' : 'Upcoming'}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ) : (
        <section>
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">Route</h3>
          <div className="mt-3 divide-y divide-[var(--border)] border-y border-[var(--border)]">
            <div className="flex items-start justify-between gap-4 py-3">
              <div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">Dispatch</p>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  {shipment.dispatch?.origin || shipment.purchaseLocation || 'Not set'} to {shipment.dispatch?.destination || originLabel}
                  {shipment.dispatch?.referenceNumber ? ` · ${shipment.dispatch.referenceNumber}` : ''}
                </p>
              </div>
              <span className="text-xs text-[var(--text-secondary)]">{activeStage === 'dispatch' ? 'Current' : progressPercent > 30 ? 'Done' : 'Waiting'}</span>
            </div>
            <div className="flex items-start justify-between gap-4 py-3">
              <div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">Ocean</p>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  {originPort} to {destinationPort}
                  {shipment.container?.vesselName ? ` · ${shipment.container.vesselName}` : ''}
                  {shipment.container?.containerNumber ? ` · ${shipment.container.containerNumber}` : ''}
                </p>
              </div>
              <span className="text-xs text-[var(--text-secondary)]">{activeStage === 'sea' ? 'Current' : progressPercent > 75 ? 'Done' : 'Waiting'}</span>
            </div>
            <div className="flex items-start justify-between gap-4 py-3">
              <div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">Transit</p>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  {shipment.transit?.origin || 'Not set'} to {shipment.transit?.destination || 'Not set'}
                  {shipment.transit?.referenceNumber ? ` · ${shipment.transit.referenceNumber}` : ''}
                </p>
              </div>
              <span className="text-xs text-[var(--text-secondary)]">{activeStage === 'delivered' ? 'Done' : activeStage === 'transit' ? 'Current' : 'Waiting'}</span>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
