'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { Button, StatusBadge, toast } from '@/components/design-system';
import { formatMoney } from '@/lib/format';
import type { Shipment, StatusColors } from '@/components/shipments/shipment-detail-types';

type ShipmentOverviewTabProps = {
  shipment: Shipment;
  statusStyle: StatusColors;
  containerStatusColors: Record<string, StatusColors>;
  isAdmin: boolean;
  canViewWorkflowCompanyDetails: boolean;
  canAssignDispatch: boolean;
  canManageWorkflow: boolean;
  canManageShipmentRecord: boolean;
  canViewPurchasePrice: boolean;
  isReleasedForTransit: boolean;
  creatingReleaseToken: boolean;
  formatStatus: (status: string) => string;
  onOpenAssignDispatch: () => void;
  onOpenAssignTransit: () => void;
  onGenerateReleaseToken: () => void;
  onRemoveFromDispatch: () => void;
  onRemoveFromTransit: () => void;
};

function formatDate(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString();
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-[var(--text-secondary)]">{label}</dt>
      <dd className="mt-0.5 text-sm font-semibold text-[var(--text-primary)]">{children}</dd>
    </div>
  );
}

function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="text-sm font-semibold text-[var(--text-primary)]">{children}</h2>;
}

export default function ShipmentOverviewTab({
  shipment,
  isAdmin,
  canViewWorkflowCompanyDetails,
  canAssignDispatch,
  canManageWorkflow,
  canManageShipmentRecord,
  canViewPurchasePrice,
  isReleasedForTransit,
  creatingReleaseToken,
  onOpenAssignDispatch,
  onOpenAssignTransit,
  onGenerateReleaseToken,
  onRemoveFromDispatch,
  onRemoveFromTransit,
}: ShipmentOverviewTabProps) {
  const vehicleLabel = [shipment.vehicleYear, shipment.vehicleMake, shipment.vehicleModel].filter(Boolean).join(' ').trim() || '—';
  const origin = shipment.container?.loadingPort || shipment.dispatch?.origin || shipment.transit?.origin || 'Not set';
  const destination = shipment.container?.destinationPort || shipment.dispatch?.destination || shipment.transit?.destination || 'Not set';
  const trackingEvents = shipment.container?.trackingEvents || [];
  const dates = [
    shipment.container?.estimatedArrival ? { label: 'Estimated arrival', value: formatDate(shipment.container.estimatedArrival) } : null,
    shipment.container?.actualArrival ? { label: 'Actual arrival', value: formatDate(shipment.container.actualArrival) } : null,
    shipment.transit?.estimatedDelivery ? { label: 'Estimated delivery', value: formatDate(shipment.transit.estimatedDelivery) } : null,
    shipment.transit?.actualDelivery ? { label: 'Actual delivery', value: formatDate(shipment.transit.actualDelivery) } : null,
  ].filter((item): item is { label: string; value: string | null } => Boolean(item?.value));

  const copyReleaseToken = () => {
    void navigator.clipboard.writeText(shipment.releaseToken || '');
    toast.success('Release token copied');
  };

  return (
    <div className="flex flex-col gap-8">
      <section>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SectionTitle>Movement</SectionTitle>
          <p className="text-sm text-[var(--text-secondary)]">
            {origin === 'Not set' && destination === 'Not set' ? 'Route not set' : `${origin} to ${destination}`}
          </p>
        </div>
        <div className="mt-3 divide-y divide-[var(--border)] border-y border-[var(--border)]">
          <div className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-[var(--text-primary)]">Dispatch</p>
                {shipment.dispatch && <StatusBadge status={shipment.dispatch.status} size="sm" />}
              </div>
              {shipment.dispatch ? (
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  {shipment.dispatch.referenceNumber}
                  {' · '}
                  {shipment.dispatch.origin} to {shipment.dispatch.destination}
                  {canViewWorkflowCompanyDetails && shipment.dispatch.company?.name ? ` · ${shipment.dispatch.company.name}` : ''}
                </p>
              ) : (
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  {shipment.containerId || shipment.transitId
                    ? 'Dispatch stage is complete.'
                    : 'Not assigned. Dispatch covers the move to the port.'}
                </p>
              )}
              <div className="mt-2 flex flex-wrap items-center gap-3">
                {shipment.dispatch && canViewWorkflowCompanyDetails && (
                  <Link href={`/dashboard/dispatches/${shipment.dispatch.id}`} className="text-sm font-medium text-[var(--accent-gold-text)] hover:underline">
                    Open dispatch
                  </Link>
                )}
                {shipment.dispatch && canManageWorkflow && shipment.status === 'DISPATCHING' && (
                  <button type="button" onClick={onRemoveFromDispatch} className="text-sm text-[var(--error)] hover:underline">
                    Remove
                  </button>
                )}
              </div>
            </div>
            {canAssignDispatch && (
              <Button size="sm" onClick={onOpenAssignDispatch}>Assign dispatch</Button>
            )}
          </div>

          <div className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-[var(--text-primary)]">Container</p>
                {shipment.container?.status && <StatusBadge status={shipment.container.status} size="sm" />}
              </div>
              {shipment.container ? (
                <>
                  <p className="mt-1 text-sm text-[var(--text-secondary)]">
                    {shipment.container.containerNumber}
                    {typeof shipment.container.progress === 'number' ? ` · ${shipment.container.progress}%` : ''}
                    {shipment.container.currentLocation ? ` · ${shipment.container.currentLocation}` : ''}
                  </p>
                  <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
                    {shipment.container.trackingNumber && <Field label="Tracking">{shipment.container.trackingNumber}</Field>}
                    {shipment.container.vesselName && <Field label="Vessel">{shipment.container.vesselName}</Field>}
                    {canViewWorkflowCompanyDetails && shipment.container.shippingLine && <Field label="Shipping line">{shipment.container.shippingLine}</Field>}
                    {shipment.container.loadingPort && <Field label="Loading port">{shipment.container.loadingPort}</Field>}
                    {shipment.container.destinationPort && <Field label="Destination port">{shipment.container.destinationPort}</Field>}
                  </dl>
                  {trackingEvents.length > 0 && (
                    <ul className="mt-4 space-y-3">
                      {trackingEvents.map((event) => (
                        <li key={event.id} className="flex items-start justify-between gap-4 text-sm">
                          <div className="min-w-0">
                            <p className="font-medium text-[var(--text-primary)]">{event.status}</p>
                            <p className="text-xs text-[var(--text-secondary)]">
                              {[event.location, event.vesselName, event.description].filter(Boolean).join(' · ') || 'No location'}
                            </p>
                          </div>
                          <time className="shrink-0 text-xs text-[var(--text-secondary)]">{formatDate(event.eventDate)}</time>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              ) : (
                <p className="mt-1 text-sm text-[var(--text-secondary)]">Not assigned.</p>
              )}
              {shipment.container && canViewWorkflowCompanyDetails && (
                <Link href={`/dashboard/containers/${shipment.containerId}`} className="mt-2 inline-flex text-sm font-medium text-[var(--accent-gold-text)] hover:underline">
                  Open container
                </Link>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-[var(--text-primary)]">Transit</p>
                {shipment.transit && <StatusBadge status={shipment.transit.status} size="sm" />}
              </div>
              {shipment.transit ? (
                <>
                  <p className="mt-1 text-sm text-[var(--text-secondary)]">
                    {shipment.transit.referenceNumber}
                    {' · '}
                    {shipment.transit.currentEvent?.origin || shipment.transit.origin}
                    {' to '}
                    {shipment.transit.currentEvent?.destination || shipment.transit.destination}
                    {canViewWorkflowCompanyDetails ? ` · ${shipment.transit.currentCompany?.name || 'No company on the current event'}` : ''}
                  </p>
                  {shipment.transit.currentEvent && (
                    <p className="mt-1 text-sm text-[var(--text-primary)]">
                      Now {shipment.transit.currentEvent.status}
                      {shipment.transit.currentEvent.location ? ` at ${shipment.transit.currentEvent.location}` : ''}
                      {shipment.transit.currentEvent.description ? ` · ${shipment.transit.currentEvent.description}` : ''}
                    </p>
                  )}
                </>
              ) : (
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  {isReleasedForTransit
                    ? 'Released and ready to assign.'
                    : 'Not assigned. Transit can start after release.'}
                </p>
              )}
              {shipment.releaseToken && (
                <p className="mt-2 text-sm text-[var(--text-secondary)]">
                  Release token <code className="font-semibold text-[var(--text-primary)]">{shipment.releaseToken}</code>
                </p>
              )}
              <div className="mt-2 flex flex-wrap items-center gap-3">
                {shipment.transit && canViewWorkflowCompanyDetails && (
                  <Link href={`/dashboard/transits/${shipment.transit.id}`} className="text-sm font-medium text-[var(--accent-gold-text)] hover:underline">
                    Open transit
                  </Link>
                )}
                {shipment.releaseToken && (
                  <button type="button" onClick={copyReleaseToken} className="text-sm font-medium text-[var(--accent-gold-text)] hover:underline">
                    Copy token
                  </button>
                )}
                {shipment.transit && canManageWorkflow && (
                  <button type="button" onClick={onRemoveFromTransit} className="text-sm text-[var(--error)] hover:underline">
                    Remove
                  </button>
                )}
              </div>
            </div>
            {canManageWorkflow && !shipment.transit && isReleasedForTransit && (
              <div className="flex flex-wrap gap-2">
                {!shipment.releaseToken && (
                  <Button variant="outline" size="sm" onClick={onGenerateReleaseToken} disabled={creatingReleaseToken}>
                    {creatingReleaseToken ? 'Generating...' : 'Release token'}
                  </Button>
                )}
                <Button size="sm" onClick={onOpenAssignTransit}>
                  Assign transit
                </Button>
              </div>
            )}
          </div>
        </div>
        {dates.length > 0 ? (
          <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
            {dates.map((item) => (
              <Field key={item.label} label={item.value ? item.label : ''}>{item.value}</Field>
            ))}
          </dl>
        ) : (
          <p className="mt-3 text-sm text-[var(--text-secondary)]">Arrival and delivery dates appear after a container or transit is assigned.</p>
        )}
      </section>

      <section className="grid gap-8 lg:grid-cols-2">
        <div>
          <SectionTitle>Vehicle</SectionTitle>
          <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3">
            <Field label="Vehicle">{vehicleLabel}</Field>
            <Field label="VIN">{shipment.vehicleVIN || '—'}</Field>
            <Field label="Weight">{shipment.weight ? `${shipment.weight} lbs` : '—'}</Field>
            <Field label="Dimensions">{shipment.dimensions || '—'}</Field>
          </dl>
          {shipment.internalNotes && (
            <p className="mt-3 text-sm text-[var(--text-secondary)]">
              <span className="font-medium text-[var(--text-primary)]">Notes. </span>
              {shipment.internalNotes}
            </p>
          )}
          {canManageShipmentRecord && (
            <Link href={`/dashboard/shipments/${shipment.id}/edit`} className="mt-3 inline-flex text-sm font-medium text-[var(--accent-gold-text)] hover:underline">
              Edit shipment
            </Link>
          )}
        </div>

        <div>
          <SectionTitle>Amounts</SectionTitle>
          <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3">
            {canViewPurchasePrice && shipment.purchasePrice != null && (
              <Field label="Purchase">{formatMoney(shipment.purchasePrice)}</Field>
            )}
            {shipment.price ? <Field label="Customer fare">{formatMoney(shipment.price)}</Field> : null}
            {isAdmin && shipment.companyShippingFare ? <Field label="Company cost">{formatMoney(shipment.companyShippingFare)}</Field> : null}
            {shipment.insuranceValue ? <Field label="Insurance">{formatMoney(shipment.insuranceValue)}</Field> : null}
            {shipment.damageCredit ? <Field label="Damage credit">-{formatMoney(shipment.damageCredit)}</Field> : null}
            {isAdmin && shipment.damageCost ? <Field label="Damage cost">{formatMoney(shipment.damageCost)}</Field> : null}
            <Field label="Created">{formatDate(shipment.createdAt) || '—'}</Field>
          </dl>
          {(shipment.damageCost || shipment.damageCredit) && (
            <p className="mt-3 text-xs text-[var(--text-secondary)]">
              {isAdmin && shipment.damageCost ? 'Damage cost is charged to the company ledger. ' : ''}
              {shipment.damageCredit ? 'Damage credit is applied to the customer invoice.' : ''}
            </p>
          )}
        </div>
      </section>

      {isAdmin && (
        <section>
          <SectionTitle>Customer</SectionTitle>
          <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-3">
            <Field label="Name">{shipment.user.name || '—'}</Field>
            <Field label="Email">{shipment.user.email}</Field>
            {shipment.user.phone && <Field label="Phone">{shipment.user.phone}</Field>}
          </dl>
        </section>
      )}
    </div>
  );
}
