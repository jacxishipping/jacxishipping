'use client';

import { JacxiButton } from '@/components/design-system/JacxiButton';
import { useState, useMemo } from 'react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { 
  AlertTriangle, 
  Bot, 
  FileUp, 
  PackagePlus, 
  Receipt, 
  Ship, 
  Truck, 
  PanelRightOpen, 
  MessageSquare, 
  Route, 
  ChevronRight,
  Sparkles
} from 'lucide-react';
import { Button, CopyButton, EmptyState } from '@/components/design-system';

import { hasPermission } from '@/lib/rbac';
import ShipmentQuickPeek from '@/components/dashboard/ShipmentQuickPeek';
import ContainerQuickPeek from '@/components/dashboard/ContainerQuickPeek';
import { 
  CustomerNotificationModal, 
  type CustomerNotificationPayload 
} from '@/components/dashboard/CustomerNotificationModal';
import { 
  RolePerspectiveSwitcher, 
  type DashboardPerspective, 
  DASHBOARD_PERSPECTIVES 
} from '@/components/dashboard/RolePerspectiveSwitcher';

export type TodayWorkItem = {
  id: string;
  exceptionKind?: 'demurrage' | 'documents' | 'tracking' | 'dispatch' | 'eta' | 'transit' | 'released';
  shipmentId?: string;
  containerId?: string;
  transitId?: string;
  dispatchId?: string;
  vin?: string;
  type?: 'dispatch' | 'container' | 'released' | 'transit';
  title: string;
  subtitle: string;
  detail: string;
  href: string;
  severityLabel: string;
  ageDays: number;
};

type RecentActivityItem = {
  id: string;
  label: string;
  description: string;
  href: string;
  timestamp: string;
};

type DashboardTodayWorkProps = {
  role?: string;
  variant?: 'full' | 'queue';
  workItems: TodayWorkItem[];
  overdueInvoicesCount: number;
  pendingInvoicesCount: number;
  failedAiJobsCount: number;
  recentActivity: RecentActivityItem[];
};

function queueOpenLabel(item: TodayWorkItem) {
  if (item.type === 'dispatch') return 'Open dispatch';
  if (item.type === 'container') return 'Open container';
  if (item.type === 'transit') return 'Open transit';
  if (item.href.includes('invoice')) return 'Open invoice';
  return 'Open shipment';
}

function queuePillClass(item: TodayWorkItem) {
  const label = item.severityLabel.toLowerCase();
  if (item.ageDays > 7 || label.includes('overdue') || label.includes('demurrage') || label.includes('risk')) {
    return 'bg-[var(--error-light)] text-[var(--error-dark)]';
  }
  if (item.type === 'released' || label.includes('released')) {
    return 'bg-[var(--info-light)] text-[var(--info-dark)]';
  }
  return 'bg-[var(--warning-light)] text-[var(--warning-dark)]';
}

function formatActivityTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return 'Recently';
  }

  return date.toLocaleString();
}

export default function DashboardTodayWork({
  role,
  variant = 'full',
  workItems,
  overdueInvoicesCount,
  pendingInvoicesCount,
  failedAiJobsCount,
  recentActivity,
}: DashboardTodayWorkProps) {
  const [peekShipmentId, setPeekShipmentId] = useState<string | null>(null);
  const [peekContainerId, setPeekContainerId] = useState<string | null>(null);
  const [queueFilter, setQueueFilter] = useState<'all' | 'demurrage' | 'documents' | 'tracking' | 'dispatch' | 'eta'>('all');
  const [notificationPayload, setNotificationPayload] = useState<CustomerNotificationPayload | null>(null);
  const [perspective, setPerspective] = useState<DashboardPerspective>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('jacxi.dashboard_perspective') as DashboardPerspective | null;
      if (saved && ['all', 'dispatcher', 'port_yard', 'finance'].includes(saved)) return saved;
    }
    return 'all';
  });

  const handlePerspectiveChange = (newP: DashboardPerspective) => {
    setPerspective(newP);
    if (typeof window !== 'undefined') {
      localStorage.setItem('jacxi.dashboard_perspective', newP);
    }
  };

  const displayedWorkItems = useMemo(() => {
    if (perspective === 'all') return workItems;

    return [...workItems].sort((a, b) => {
      const aText = `${a.title} ${a.subtitle} ${a.detail} ${a.severityLabel}`.toLowerCase();
      const bText = `${b.title} ${b.subtitle} ${b.detail} ${b.severityLabel}`.toLowerCase();

      let aMatch = false;
      let bMatch = false;

      if (perspective === 'dispatcher') {
        aMatch = aText.includes('dispatch') || aText.includes('pickup') || aText.includes('tow') || aText.includes('inland') || a.type === 'dispatch';
        bMatch = bText.includes('dispatch') || bText.includes('pickup') || bText.includes('tow') || bText.includes('inland') || b.type === 'dispatch';
      } else if (perspective === 'port_yard') {
        aMatch = aText.includes('container') || aText.includes('port') || aText.includes('yard') || aText.includes('dock') || aText.includes('demurrage') || a.type === 'container';
        bMatch = bText.includes('container') || bText.includes('port') || bText.includes('yard') || bText.includes('dock') || bText.includes('demurrage') || b.type === 'container';
      } else if (perspective === 'finance') {
        aMatch = aText.includes('invoice') || aText.includes('paid') || aText.includes('price') || aText.includes('revenue') || aText.includes('balance');
        bMatch = bText.includes('invoice') || bText.includes('paid') || bText.includes('price') || bText.includes('revenue') || bText.includes('balance');
      }

      if (aMatch && !bMatch) return -1;
      if (!aMatch && bMatch) return 1;
      return 0;
    });
  }, [workItems, perspective]);

  const queueFilterOptions = useMemo(() => {
    const kinds = [
      { id: 'demurrage', label: 'Demurrage' },
      { id: 'documents', label: 'Documents' },
      { id: 'tracking', label: 'Tracking' },
      { id: 'dispatch', label: 'Dispatch' },
      { id: 'eta', label: 'ETA' },
    ] as const;
    return [
      { id: 'all' as const, label: 'All', count: displayedWorkItems.length },
      ...kinds.map((kind) => ({
        ...kind,
        count: displayedWorkItems.filter((item) => item.exceptionKind === kind.id).length,
      })),
    ].filter((option) => option.id === 'all' || option.count > 0);
  }, [displayedWorkItems]);

  const queueItems = useMemo(
    () =>
      queueFilter === 'all'
        ? displayedWorkItems
        : displayedWorkItems.filter((item) => item.exceptionKind === queueFilter),
    [displayedWorkItems, queueFilter]
  );

  const visibleQuickActions = [
    hasPermission(role, 'shipments:manage')
      ? {
          label: 'Create Shipment',
          href: '/dashboard/shipments/new',
          icon: <PackagePlus className="h-4 w-4" />,
        }
      : null,
    hasPermission(role, 'containers:manage')
      ? {
          label: 'Add Container',
          href: '/dashboard/containers/new',
          icon: <Ship className="h-4 w-4" />,
        }
      : null,
    hasPermission(role, 'dispatches:manage')
      ? {
          label: 'Open Dispatches',
          href: '/dashboard/dispatches',
          icon: <Truck className="h-4 w-4" />,
        }
      : null,
    hasPermission(role, 'invoices:manage')
      ? {
          label: 'Create Invoice',
          href: '/dashboard/invoices/new',
          icon: <Receipt className="h-4 w-4" />,
        }
      : null,
    hasPermission(role, 'finance:manage')
      ? {
          label: 'Upload Price List',
          href: '/dashboard/finance/companies',
          icon: <FileUp className="h-4 w-4" />,
        }
      : null,
  ].filter(Boolean) as Array<{ label: string; href: string; icon: ReactNode }>;

  const focusCards = useMemo(() => {
    const cards = [
      {
        label: 'Urgent Work',
        value: displayedWorkItems.length,
        detail: displayedWorkItems.length > 0 ? 'Open exceptions in view' : 'No operational exceptions',
        tone: displayedWorkItems.length > 0
          ? 'bg-[var(--warning-light)] text-[var(--warning-dark)]'
          : 'bg-[var(--success-light)] text-[var(--success-dark)]',
        href: '#top-exceptions-list',
      },
      {
        label: 'Overdue Invoices',
        value: overdueInvoicesCount,
        detail: overdueInvoicesCount > 0 ? 'Payment follow-up needed' : 'No overdue invoices',
        tone: overdueInvoicesCount > 0
          ? 'bg-[var(--error-light)] text-[var(--error-dark)]'
          : 'bg-[var(--success-light)] text-[var(--success-dark)]',
        href: '/dashboard/invoices?status=OVERDUE',
      },
      {
        label: 'Pending Invoices',
        value: pendingInvoicesCount,
        detail: pendingInvoicesCount > 0 ? 'Awaiting payment or review' : 'No pending invoices',
        tone: pendingInvoicesCount > 0
          ? 'bg-[var(--warning-light)] text-[var(--warning-dark)]'
          : 'bg-[var(--success-light)] text-[var(--success-dark)]',
        href: '/dashboard/invoices?status=PENDING',
      },
      {
        label: 'AI Failures',
        value: failedAiJobsCount,
        detail: failedAiJobsCount > 0 ? 'Check AI logs/settings' : 'AI jobs healthy',
        tone: failedAiJobsCount > 0
          ? 'bg-[var(--error-light)] text-[var(--error-dark)]'
          : 'bg-[var(--success-light)] text-[var(--success-dark)]',
        href: '/dashboard/ai-logs',
      },
    ];

    if (perspective === 'finance') {
      return [cards[1], cards[2], cards[0], cards[3]];
    }
    return cards;
  }, [displayedWorkItems.length, overdueInvoicesCount, pendingInvoicesCount, failedAiJobsCount, perspective]);

  const handleOpenNotification = (e: React.MouseEvent, item: TodayWorkItem) => {
    e.preventDefault();
    e.stopPropagation();
    setNotificationPayload({
      vehicleDetails: item.title,
      vin: item.vin,
      trackingLink: typeof window !== 'undefined' ? `${window.location.origin}${item.href}` : item.href,
    });
  };

  const handleQuickPeek = (e: React.MouseEvent, item: TodayWorkItem) => {
    e.preventDefault();
    e.stopPropagation();
    if (item.type === 'container' && item.containerId) {
      setPeekContainerId(item.containerId);
    } else if (item.shipmentId) {
      setPeekShipmentId(item.shipmentId);
    }
  };

  const activePerspectiveMeta = DASHBOARD_PERSPECTIVES.find((p) => p.id === perspective) || DASHBOARD_PERSPECTIVES[0];

  if (variant === 'queue') {
    return (
      <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--panel)]">
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-4 py-3">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Needs attention</h2>
            <p className="text-xs text-[var(--text-secondary)]">Open the record, resolve it, then come back.</p>
          </div>
          <span className="shrink-0 rounded-full border border-[var(--border)] bg-[var(--background)] px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--text-secondary)]">
            {displayedWorkItems.length}
          </span>
        </div>
        {displayedWorkItems.length > 0 && (
          <div className="flex flex-wrap gap-1.5 border-b border-[var(--border)] px-4 py-2">
            {queueFilterOptions.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setQueueFilter(option.id)}
                aria-pressed={queueFilter === option.id}
                className={`rounded-full px-3 py-1.5 text-[11px] font-medium transition-colors ${
                  queueFilter === option.id
                    ? 'bg-[var(--text-primary)] text-[var(--panel)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--background)] hover:text-[var(--text-primary)]'
                }`}
              >
                {option.label}
                <span className="ml-1 tabular-nums opacity-70">{option.count}</span>
              </button>
            ))}
          </div>
        )}
        {queueItems.length === 0 ? (
          <EmptyState
            icon={<AlertTriangle />}
            title="Nothing waiting"
            description="Stuck shipments, containers, and dispatches show up here."
          />
        ) : (
          <ul>
            {queueItems.slice(0, 10).map((item) => (
              <li key={item.id} className="flex items-center gap-3 border-b border-[var(--border)] px-4 py-3 last:border-b-0">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-[var(--text-primary)]">{item.title}</div>
                  <div className="truncate text-xs text-[var(--text-secondary)]">{item.subtitle}</div>
                </div>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${queuePillClass(item)}`}>
                  {item.severityLabel}
                </span>
                <span className="w-10 shrink-0 text-right text-xs tabular-nums text-[var(--text-secondary)]">{item.ageDays}d</span>
                <Button href={item.href} variant="ghost" size="sm" className="max-md:!h-11 max-md:!px-4">
                  {queueOpenLabel(item)}
                </Button>
              </li>
            ))}
          </ul>
        )}
        {queueItems.length > 10 && (
          <p className="border-t border-[var(--border)] px-4 py-2 text-[11px] text-[var(--text-secondary)]">
            Showing 10 of {queueItems.length}
          </p>
        )}
        <ShipmentQuickPeek
          shipmentId={peekShipmentId}
          open={Boolean(peekShipmentId)}
          onClose={() => setPeekShipmentId(null)}
        />
        <ContainerQuickPeek
          containerId={peekContainerId}
          open={Boolean(peekContainerId)}
          onClose={() => setPeekContainerId(null)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Header row */}
      <div className="mb-2 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Priority Work</h2>
          <p className="text-xs text-[var(--text-secondary)]">Urgent exceptions, quick resolvers, and role-focused workflows</p>
        </div>
        <Button href="/dashboard/shipments" variant="ghost" size="sm">
          Workbench
        </Button>
      </div>

      {/* Role Perspective Switcher Bar */}
      <RolePerspectiveSwitcher
        activePerspective={perspective}
        onChange={handlePerspectiveChange}
        className="mb-3"
      />

      {/* Interactive focus metrics */}
      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {focusCards.map((card) => (
          <Link
            key={card.label}
            href={card.href}
            className="group min-h-[72px] rounded-xl border border-[var(--border)] bg-[var(--panel)] px-3 py-2.5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[rgba(var(--accent-gold-rgb),0.45)] hover:shadow-[0_8px_24px_rgba(15,23,42,0.08)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[rgba(var(--accent-gold-rgb),0.35)]"
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[10px] font-medium uppercase tracking-wide text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]">
                {card.label}
              </span>
              <span className={`rounded-md px-1.5 py-0.5 text-lg font-semibold tabular-nums ${card.tone}`}>{card.value}</span>
            </div>
            <div className="mt-0.5 truncate text-[10px] text-[var(--text-secondary)]">{card.detail}</div>
          </Link>
        ))}
      </div>

      {/* Urgent items list with 1-click inline resolvers */}
      <div className="mb-4" id="top-exceptions-list">
        <div className="mb-1.5 flex items-center justify-between flex-wrap gap-1">
          <div className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[var(--text-secondary)] flex items-center gap-1.5">
            <span>Exceptions ({displayedWorkItems.length})</span>
            {perspective !== 'all' && (
              <span 
                className="px-1.5 py-0.5 rounded text-[10px] font-bold tracking-normal uppercase"
                style={{ backgroundColor: activePerspectiveMeta.badgeBg, color: activePerspectiveMeta.color }}
              >
                {activePerspectiveMeta.shortLabel} Spotlight
              </span>
            )}
          </div>
          <span className="text-[10px] text-[var(--text-secondary)]">1-Click quick actions available</span>
        </div>
        {displayedWorkItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--background)]">
            <EmptyState
              icon={<Sparkles className="h-8 w-8" />}
              title="No urgent exceptions"
              description="Nothing needs attention in this view. Check shipments or invoices if you want to keep moving work."
              action={
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button href="/dashboard/shipments" variant="outline" size="sm">
                    Open Shipments
                  </Button>
                  <Button href="/dashboard/invoices" variant="primary" size="sm">
                    Review Invoices
                  </Button>
                </div>
              }
            />
          </div>
        ) : (
          <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] bg-[var(--panel)] text-sm shadow-sm overflow-hidden">
            {displayedWorkItems.slice(0, 4).map((item) => {
              const isHigh = item.severityLabel.toLowerCase().includes('high') || item.severityLabel.toLowerCase().includes('critical') || item.ageDays > 7;
              const hasShipmentOrContainer = Boolean(item.shipmentId || item.containerId);

              return (
                <div
                  key={item.id}
                  className="group flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 hover:bg-[var(--background)] transition-all"
                >
                  {/* Left: Info */}
                  <Link
                    href={item.href}
                    className="flex min-w-0 items-center gap-3 flex-1"
                  >
                    <div className={`rounded-lg p-2 shrink-0 ${isHigh ? 'bg-red-500/10 text-red-500' : 'bg-amber-500/10 text-amber-500'}`}>
                      <AlertTriangle className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          title={item.title}
                          className="min-w-0 truncate font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-gold-text)] transition-colors"
                        >
                          {item.title}
                        </span>
                        <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                          isHigh ? 'bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20' : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
                        }`}>
                          {item.severityLabel}
                        </span>
                        {item.vin && (
                          <span onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}>
                            <CopyButton value={item.vin} label="VIN" />
                          </span>
                        )}
                      </div>
                      <div
                        title={`${item.subtitle} • ${item.detail}`}
                        className="truncate text-xs text-[var(--text-secondary)] mt-0.5"
                      >
                        {item.subtitle} • {item.detail}
                      </div>
                    </div>
                  </Link>

                  {/* Right: Inline 1-Click Action Resolvers */}
                  <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 pt-1 sm:pt-0 border-t sm:border-t-0 border-[var(--border)]">
                    <div className="mr-1 hidden text-right text-xs lg:block">
                      <div className="font-semibold tabular-nums text-[var(--text-primary)]">{item.ageDays}d old</div>
                      <div className="text-[10px] text-[var(--text-secondary)]">Pending review</div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {/* 1. Quick Peek Drawer Trigger */}
                      {hasShipmentOrContainer && (
                        <JacxiButton
                          type="button"
                          variant="outline"
                          onClick={(e) => handleQuickPeek(e, item)}
                          title="Quick peek details in side drawer"
                          aria-label="Quick peek details in side drawer"
                          style={{ fontFamily: 'inherit' }}
                          className="!inline-flex !items-center !gap-1 !px-2 !py-1 !text-xs !rounded-lg !border !border-[var(--border)] !bg-transparent !text-[var(--text-secondary)] hover:!text-[var(--text-primary)] hover:!border-[var(--accent-gold)] hover:!bg-[var(--panel)] shadow-none transition-all cursor-pointer"
                        >
                          <PanelRightOpen className="h-3.5 w-3.5 text-[var(--accent-gold-text)]" />
                          <span className="hidden md:inline">Peek</span>
                        </JacxiButton>
                      )}

                      {/* 2. Contextual Action: Create transit, reassign dispatch, or track route */}
                      {item.type === 'released' && item.shipmentId && (
                        <Link
                          href={`/dashboard/transits/new?shipmentId=${item.shipmentId}`}
                          className="flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg bg-[var(--accent-gold)] text-[var(--accent-gold-foreground)] font-semibold hover:opacity-90 transition-all shadow-xs"
                          title="Assign to final transit leg"
                        >
                          <Route className="h-3.5 w-3.5" />
                          <span>Transit Leg</span>
                        </Link>
                      )}

                      {item.type === 'dispatch' && (
                        <Link
                          href="/dashboard/dispatches"
                          className="flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400 font-semibold hover:bg-amber-500/20 transition-all"
                          title="Open Dispatch operations"
                        >
                          <Truck className="h-3.5 w-3.5" />
                          <span>Dispatch Hub</span>
                        </Link>
                      )}

                      {item.type === 'container' && (
                        <Link
                          href={item.href}
                          className="flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg border border-blue-500/30 bg-blue-500/10 text-blue-600 dark:text-blue-400 font-semibold hover:bg-blue-500/20 transition-all"
                          title="Track Ocean Route"
                        >
                          <Ship className="h-3.5 w-3.5" />
                          <span>Ocean Route</span>
                        </Link>
                      )}

                      {/* 3. Customer Notification / Nudge Modal */}
                      <JacxiButton
                        type="button"
                        variant="outline"
                        onClick={(e) => handleOpenNotification(e, item)}
                        title="Send SMS/WhatsApp notification or nudge"
                        aria-label="Send notification"
                        style={{ fontFamily: 'inherit' }}
                          className="!inline-flex !min-h-11 !min-w-11 !items-center !justify-center !rounded-lg !border !border-[var(--border)] !bg-transparent !p-1.5 !text-xs !text-[var(--text-secondary)] shadow-none transition-all duration-200 hover:!border-[var(--accent-gold)] hover:!bg-[var(--background)] hover:!text-[var(--text-primary)] focus-visible:!ring-2 focus-visible:!ring-[rgba(var(--accent-gold-rgb),0.35)] cursor-pointer"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                        </JacxiButton>

                      {/* 4. Full Page Navigation */}
                      <Link
                        href={item.href}
                        className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-[var(--border)] p-1 text-[var(--text-secondary)] transition-all hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold-text)]"
                        title="Open full page"
                        aria-label="Open full page"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Quick actions - horizontal compact row */}
      <div>
        <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.15em] text-[var(--text-secondary)]">
          Quick actions
        </div>
        <div className="flex flex-wrap gap-2">
          {visibleQuickActions.map((action) => (
            <Button
              key={action.href}
              href={action.href}
              variant="outline"
              size="sm"
              icon={action.icon}
              className="text-xs"
            >
              {action.label}
            </Button>
          ))}
        </div>
      </div>

      {/* Recent activity - very compact */}
      {recentActivity.length > 0 && (
        <div className="mt-4 border-t border-[var(--border)] pt-3">
          <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.15em] text-[var(--text-secondary)]">
            Recent activity
          </div>
          <div className="space-y-1 text-xs">
            {recentActivity.slice(0, 3).map((activity) => (
              <Link
                key={activity.id}
                href={activity.href}
                className="flex min-h-[32px] items-center gap-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors py-1.5"
              >
                <Bot className="h-3 w-3 text-[var(--accent-gold-text)] shrink-0" />
                <span className="truncate">{activity.label}: {activity.description}</span>
                <span className="ml-auto shrink-0 text-[10px] opacity-60">{formatActivityTime(activity.timestamp)}</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Drawers & Modals for 1-Click Operations */}
      <ShipmentQuickPeek
        shipmentId={peekShipmentId}
        open={Boolean(peekShipmentId)}
        onClose={() => setPeekShipmentId(null)}
      />

      <ContainerQuickPeek
        containerId={peekContainerId}
        open={Boolean(peekContainerId)}
        onClose={() => setPeekContainerId(null)}
      />

      {notificationPayload && (
        <CustomerNotificationModal
          open={Boolean(notificationPayload)}
          onClose={() => setNotificationPayload(null)}
          payload={notificationPayload}
        />
      )}
    </div>
  );
}
