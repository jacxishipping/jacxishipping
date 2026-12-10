'use client';

import Link from 'next/link';
import type { MouseEvent } from 'react';
import {
  AlertTriangle,
  Calendar,
  Clock,
  Compass,
  DollarSign,
  FileText,
  Layers,
  MapPin,
  MoreVertical,
  Package,
  PanelRightOpen,
  Receipt,
  Ship,
  ShieldCheck,
} from 'lucide-react';
import { CopyButton, IconButton, StatusBadge, Tooltip } from '@/components/design-system';
import { TrackingSourceBadge } from '@/components/tracking/TrackingSourceBadge';
import { getContainerDemurrageInfo } from '@/lib/container-demurrage';

export interface ContainerCardData {
  id: string;
  containerNumber: string;
  trackingNumber: string | null;
  vesselName: string | null;
  destinationPort: string | null;
  estimatedArrival: string | null;
  actualArrival?: string | null;
  status: string;
  progress: number;
  currentCount: number;
  maxCapacity: number;
  trackingEvents?: Array<{
    id: string;
    status: string;
    eventDate: string;
    source?: string | null;
  }>;
  _count: {
    shipments: number;
    expenses: number;
    invoices: number;
    documents: number;
  };
}

interface ContainerCardProps {
  container: ContainerCardData;
  onTrackRoute: () => void;
  onOpenPlanner: () => void;
  onQuickPeek: () => void;
  onMenu: (event: MouseEvent<HTMLElement>) => void;
}

function DemurrageIcon({ level }: { level: string }) {
  if (level === 'critical') return <AlertTriangle className="h-3.5 w-3.5 shrink-0" />;
  if (level === 'warning') return <Clock className="h-3.5 w-3.5 shrink-0" />;
  if (level === 'approaching') return <Compass className="h-3.5 w-3.5 shrink-0" />;
  return <ShieldCheck className="h-3.5 w-3.5 shrink-0" />;
}

export default function ContainerCard({
  container,
  onTrackRoute,
  onOpenPlanner,
  onQuickPeek,
  onMenu,
}: ContainerCardProps) {
  const demurrage = getContainerDemurrageInfo(container);
  const source = container.trackingEvents?.[0]?.source;
  const eta = container.estimatedArrival
    ? new Date(container.estimatedArrival).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : null;

  return (
    <article className="group relative isolate flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--panel)] p-4 shadow-[var(--shadow-hover)] transition-[transform,box-shadow,border-color] duration-300 ease-out hover:-translate-y-1 hover:border-[rgba(var(--accent-gold-rgb),0.45)] hover:shadow-[0_20px_40px_rgba(var(--shadow-rgb),0.14)] sm:p-5">
      {/* Whole card is the primary target; action buttons sit above it. */}
      <Link
        href={`/dashboard/containers/${container.id}`}
        aria-label={`Open container ${container.containerNumber}`}
        className="!absolute inset-0 z-10 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--panel)]"
      />

      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-1.5">
            <h3 className="truncate font-mono text-sm font-bold text-[var(--text-primary)]">
              {container.containerNumber}
            </h3>
            <span className="relative z-20"><CopyButton value={container.containerNumber} label="Container #" /></span>
          </div>
          {container.trackingNumber && (
            <div className="mt-0.5 flex min-w-0 items-center gap-1.5">
              <p className="truncate font-mono text-xs text-[var(--text-secondary)]">
                {container.trackingNumber}
              </p>
              <span className="relative z-20"><CopyButton value={container.trackingNumber} label="Tracking #" /></span>
            </div>
          )}
          {source && (
            <div className="mt-1.5">
              <TrackingSourceBadge source={source} size="xs" />
            </div>
          )}
        </div>
        <StatusBadge status={container.status} size="sm" />
      </div>

      <div className="relative mt-4">
        <div className="flex items-center justify-between text-[11px] font-medium text-[var(--text-secondary)]">
          <span>Journey progress</span>
          <span className="tabular-nums text-[var(--text-primary)]">{container.progress}%</span>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--border)]">
          <div
            className="h-full rounded-full bg-[var(--accent-gold)] transition-[width] duration-300 ease-out"
            style={{ width: `${Math.min(100, Math.max(0, container.progress))}%` }}
          />
        </div>
      </div>

      {demurrage.badgeLabel && (
        <div className="relative z-20 mt-3">
          <Tooltip title={demurrage.tooltipText}>
            <span
              className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium ${demurrage.colorClass}`}
            >
              <DemurrageIcon level={demurrage.level} />
              {demurrage.badgeLabel}
            </span>
          </Tooltip>
        </div>
      )}

      <dl className="relative mt-4 grid gap-x-4 gap-y-2 text-xs sm:grid-cols-2">
        {container.vesselName && (
          <div className="flex min-w-0 items-center gap-1.5">
            <Ship className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
            <dt className="sr-only">Vessel</dt>
            <dd className="truncate text-[var(--text-secondary)]">{container.vesselName}</dd>
          </div>
        )}
        {container.destinationPort && (
          <div className="flex min-w-0 items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
            <dt className="sr-only">Destination</dt>
            <dd className="truncate text-[var(--text-secondary)]">{container.destinationPort}</dd>
          </div>
        )}
        {eta && (
          <div className="flex min-w-0 items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
            <dt className="sr-only">Estimated arrival</dt>
            <dd className="truncate text-[var(--text-secondary)]">ETA {eta}</dd>
          </div>
        )}
      </dl>

      <div className="relative mt-4 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
        <div className="flex min-w-0 items-center gap-3 text-xs text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-1" title="Loaded vehicles / capacity">
            <Package className="h-3.5 w-3.5 text-[var(--accent-gold-text)]" aria-hidden="true" />
            <span className="font-semibold tabular-nums text-[var(--text-primary)]">
              {container.currentCount}/{container.maxCapacity}
            </span>
          </span>
          <span className="inline-flex items-center gap-1" title="Documents">
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="tabular-nums">{container._count.documents}</span>
          </span>
          <span className="inline-flex items-center gap-1" title="Expenses">
            <DollarSign className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="tabular-nums">{container._count.expenses}</span>
          </span>
          <span className="inline-flex items-center gap-1" title="Invoices">
            <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="tabular-nums">{container._count.invoices}</span>
          </span>
        </div>

        <div className="relative z-20 flex shrink-0 items-center gap-0.5">
          <IconButton
            icon={<Compass className="h-4 w-4" />}
            ariaLabel="Track route on Ocean Map"
            title="Track route on Ocean Map"
            variant="ghost"
            size="sm"
            onClick={(event) => {
              event.stopPropagation();
              onTrackRoute();
            }}
          />
          <IconButton
            icon={<Layers className="h-4 w-4" />}
            ariaLabel="2D Visual Load Planner"
            title="2D Visual Load Planner"
            variant="ghost"
            size="sm"
            onClick={(event) => {
              event.stopPropagation();
              onOpenPlanner();
            }}
          />
          <IconButton
            icon={<PanelRightOpen className="h-4 w-4" />}
            ariaLabel="Quick peek container manifest"
            title="Quick peek container manifest"
            variant="ghost"
            size="sm"
            onClick={(event) => {
              event.stopPropagation();
              onQuickPeek();
            }}
          />
          <IconButton
            icon={<MoreVertical className="h-4 w-4" />}
            ariaLabel="Container actions"
            title="Container actions"
            variant="ghost"
            size="sm"
            onClick={(event) => {
              event.stopPropagation();
              onMenu(event);
            }}
          />
        </div>
      </div>
    </article>
  );
}
