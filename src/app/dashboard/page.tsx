import { Suspense } from 'react';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { hasPermission } from '@/lib/rbac';
import { DashboardSurface } from '@/components/dashboard/DashboardSurface';
import DashboardTodayWork from '@/components/dashboard/DashboardTodayWork';
import CustomerDashboardSummary from '@/components/dashboard/CustomerDashboardSummary';
import { Button, PageHeader } from '@/components/design-system';
import { getContainerDemurrageInfo } from '@/lib/container-demurrage';

// Force dynamic rendering (requires database connection)
export const dynamic = 'force-dynamic';

// Helper for currency if not available
const formatDateKey = (date: Date) => {
    const normalized = new Date(date);
    normalized.setHours(0, 0, 0, 0);
    return normalized.toISOString().slice(0, 10);
};

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const DASHBOARD_AGE_THRESHOLDS = {
    dispatchStuckDays: 7,
    releasedAwaitingTransitDays: 5,
    staleTrackingDays: 7,
    missingDocumentsDays: 3,
} as const;

const differenceInWholeDays = (start: Date, end: Date) => {
    const utcStart = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
    const utcEnd = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
    return Math.max(0, Math.floor((utcEnd - utcStart) / MS_PER_DAY));
};

const formatShortDate = (value: Date | string | null | undefined) => {
    if (!value) return 'Unknown';

    return new Date(value).toLocaleDateString();
};

export type DashboardExceptionKind =
    | 'demurrage'
    | 'documents'
    | 'tracking'
    | 'dispatch'
    | 'eta'
    | 'transit'
    | 'released';

export type DashboardExceptionItem = {
    id: string;
    exceptionKind: DashboardExceptionKind;
    shipmentId?: string;
    containerId?: string;
    transitId?: string;
    dispatchId?: string;
    vin?: string;
    type: 'dispatch' | 'container' | 'released' | 'transit';
    title: string;
    subtitle: string;
    detail: string;
    href: string;
    severityLabel: string;
    ageDays: number;
};

const buildVehicleLabel = (shipment: {
    id: string;
    vehicleYear: number | null;
    vehicleMake: string | null;
    vehicleModel: string | null;
    vehicleVIN: string | null;
}) => {
    const vehicleLabel = [shipment.vehicleYear, shipment.vehicleMake, shipment.vehicleModel]
        .filter(Boolean)
        .join(' ')
        .trim();

    if (shipment.vehicleVIN && vehicleLabel) {
        return `${vehicleLabel} (${shipment.vehicleVIN})`;
    }

    return shipment.vehicleVIN || vehicleLabel || `Shipment ${shipment.id.slice(0, 8)}`;
};

type DashboardDataOptions = {
    canReadAllShipments: boolean;
    canReadAllContainers: boolean;
    canReadAllInvoices: boolean;
    canManageDispatches: boolean;
};

const dispatchStatusLabels: Record<string, string> = {
    PENDING: 'Pending',
    DISPATCHED: 'Dispatched',
    ARRIVED_AT_PORT: 'Arrived At Port',
    COMPLETED: 'Completed',
    CANCELLED: 'Cancelled',
};

function buildDashboardFilters(
    userId: string | undefined,
    options: DashboardDataOptions,
) {
    const effectiveUserId = userId ?? '';
    const { canReadAllShipments, canReadAllContainers, canReadAllInvoices, canManageDispatches } = options;
    const shipmentUserFilter = canReadAllShipments ? {} : { userId: effectiveUserId };
    const containerUserFilter = canReadAllContainers ? {} : { shipments: { some: { userId: effectiveUserId } } };
    const invoiceUserFilter = canReadAllInvoices ? {} : { userId: effectiveUserId };
    const dispatchVisibilityFilter = canManageDispatches
        ? canReadAllShipments
            ? {}
            : { shipments: { some: { userId: effectiveUserId } } }
        : null;

    return { effectiveUserId, shipmentUserFilter, containerUserFilter, invoiceUserFilter, dispatchVisibilityFilter };
}

// Fast queries: cheap counts and aggregates that power the KPI strip and chart.
// Kept separate from the heavy workflow-records query so this section can stream
// to the browser while the slow data is still loading.
async function getDashboardKpiData(
    userId: string | undefined,
    options: DashboardDataOptions,
) {
    const trendDays = 30;
    const today = new Date();
    const startDate = new Date(today);
    startDate.setDate(startDate.getDate() - (trendDays - 1));
    startDate.setHours(0, 0, 0, 0);

    const {
        effectiveUserId,
        shipmentUserFilter,
        containerUserFilter,
        invoiceUserFilter,
        dispatchVisibilityFilter,
    } = buildDashboardFilters(userId, options);
    const { canReadAllShipments, canManageDispatches } = options;

    // Parallelize all independent DB queries
    const [
        activeShipmentsCount,
        activeContainersCount,
        pendingInvoices,
        shipmentStats,
        shipmentsInRange,
        containerUtilization,
        dispatchStats,
        overdueInvoicesCount,
        pendingInvoicesCount,
        failedAiJobsCount,
    ] = await Promise.all([
        // 1. KPI Stats
        prisma.shipment.count({
            where: {
                ...shipmentUserFilter,
                status: {
                    in: ['ON_HAND', 'DISPATCHING', 'IN_TRANSIT', 'IN_TRANSIT_TO_DESTINATION']
                }
            }
        }),

        prisma.container.count({
            where: {
                ...containerUserFilter,
                status: {
                    in: ['LOADED', 'IN_TRANSIT', 'ARRIVED_PORT', 'CUSTOMS_CLEARANCE']
                }
            }
        }),

        prisma.userInvoice.aggregate({
            _sum: {
                total: true
            },
            where: {
                ...invoiceUserFilter,
                status: {
                    in: ['PENDING', 'OVERDUE']
                }
            }
        }),

        // 3. Counts by Status for Chart/Progress
        prisma.shipment.groupBy({
            by: ['status'],
            _count: true,
            where: shipmentUserFilter,
        }),

        prisma.shipment.findMany({
            where: {
                ...shipmentUserFilter,
                createdAt: {
                    gte: startDate,
                },
            },
            select: {
                createdAt: true,
                status: true,
            },
        }),

        prisma.container.findMany({
            where: containerUserFilter,
            select: {
                containerNumber: true,
                currentCount: true,
                maxCapacity: true,
            },
            orderBy: {
                updatedAt: 'desc',
            },
            take: 6,
        }),

        canManageDispatches && dispatchVisibilityFilter
            ? prisma.dispatch.groupBy({
                by: ['status'],
                _count: true,
                where: dispatchVisibilityFilter,
            })
            : Promise.resolve([]),

        prisma.userInvoice.count({
            where: {
                ...invoiceUserFilter,
                status: 'OVERDUE',
            },
        }),

        prisma.userInvoice.count({
            where: {
                ...invoiceUserFilter,
                status: 'PENDING',
            },
        }),

        prisma.aiInteractionLog.count({
            where: {
                status: 'FAILED',
                ...(canReadAllShipments ? {} : { actorUserId: effectiveUserId }),
            },
        }),
    ]);

    const shipmentTrendMap = new Map<string, { shipments: number; inTransit: number }>();
    for (let i = 0; i < trendDays; i += 1) {
        const date = new Date(startDate);
        date.setDate(startDate.getDate() + i);
        shipmentTrendMap.set(formatDateKey(date), { shipments: 0, inTransit: 0 });
    }

    shipmentsInRange.forEach((shipment) => {
        const key = formatDateKey(shipment.createdAt);
        const current = shipmentTrendMap.get(key) ?? { shipments: 0, inTransit: 0 };
        current.shipments += 1;
        if (['DISPATCHING', 'IN_TRANSIT', 'IN_TRANSIT_TO_DESTINATION'].includes(shipment.status)) {
            current.inTransit += 1;
        }
        shipmentTrendMap.set(key, current);
    });

    const shipmentTrends = Array.from(shipmentTrendMap.entries()).map(([date, counts]) => ({
        date,
        shipments: counts.shipments,
        inTransit: counts.inTransit,
    }));

    const fourteenDaysAgo = new Date(today);
    fourteenDaysAgo.setDate(today.getDate() - 14);
    const twentyEightDaysAgo = new Date(today);
    twentyEightDaysAgo.setDate(today.getDate() - 28);

    const priorCount = shipmentsInRange.filter((shipment) => shipment.createdAt >= twentyEightDaysAgo && shipment.createdAt < fourteenDaysAgo).length;
    const currentCount = shipmentsInRange.filter((shipment) => shipment.createdAt >= fourteenDaysAgo).length;
    // A trend % is only meaningful when both periods have shipments. With a
    // zero baseline the divisor would be fabricated (Math.max(prior, 1)),
    // and with a zero current period the -100% reads as a collapse of the
    // live operation even though the active counts (all-time, by status)
    // are untouched. Omit the pill in both cases instead of showing a
    // number; the KPI grid renders no trend pill when this is undefined.
    const shipmentTrend =
        priorCount > 0 && currentCount > 0
            ? {
                value: Math.round(((currentCount - priorCount) / priorCount) * 100),
                isPositive: currentCount >= priorCount,
            }
            : undefined;

    return {
        activeShipmentsCount,
        activeContainersCount,
        pendingRevenue: pendingInvoices._sum.total || 0,
        shipmentStats,
        shipmentTrends,
        shipmentTrend,
        containerUtilization: containerUtilization.map((container) => ({
            containerNumber: container.containerNumber,
            utilization: container.currentCount,
            capacity: container.maxCapacity,
        })),
        activeDispatchesCount: dispatchStats.reduce((total, stat) => {
            return ['PENDING', 'DISPATCHED', 'ARRIVED_AT_PORT'].includes(stat.status)
                ? total + stat._count
                : total;
        }, 0),
        dispatchStats: dispatchStats.map((stat) => ({
            status: stat.status,
            label: dispatchStatusLabels[stat.status] ?? stat.status,
            count: stat._count,
        })),
        overdueInvoicesCount,
        pendingInvoicesCount,
        failedAiJobsCount,
        canManageDispatches,
    };
}

// Heavy queries: full workflow scan across shipments plus audit activity.
// These power the aging-exception and recent-activity sections and are the
// slowest part of the page, so they load in a separate Suspense boundary.
async function getDashboardWorkData(
    userId: string | undefined,
    options: DashboardDataOptions,
) {
    const {
        effectiveUserId,
        shipmentUserFilter,
        dispatchVisibilityFilter,
    } = buildDashboardFilters(userId, options);
    const { canReadAllShipments, canManageDispatches } = options;

    const [shipmentWorkflowRecords, recentDispatches, recentShipmentActivity, openContainers] = await Promise.all([
        prisma.shipment.findMany({
            where: shipmentUserFilter,
            select: {
                id: true,
                vehicleMake: true,
                vehicleModel: true,
                vehicleYear: true,
                vehicleVIN: true,
                status: true,
                createdAt: true,
                dispatchId: true,
                containerId: true,
                transitId: true,
                dispatch: {
                    select: {
                        id: true,
                        referenceNumber: true,
                        dispatchDate: true,
                        estimatedArrival: true,
                        actualArrival: true,
                        status: true,
                    },
                },
                container: {
                    select: {
                        id: true,
                        containerNumber: true,
                        estimatedArrival: true,
                        actualArrival: true,
                        status: true,
                    },
                },
                transit: {
                    select: {
                        id: true,
                        referenceNumber: true,
                        dispatchDate: true,
                        estimatedDelivery: true,
                        actualDelivery: true,
                        status: true,
                    },
                },
            },
        }),

        canManageDispatches && dispatchVisibilityFilter
            ? prisma.dispatch.findMany({
                where: {
                    ...dispatchVisibilityFilter,
                    status: {
                        in: ['PENDING', 'DISPATCHED', 'ARRIVED_AT_PORT'],
                    },
                },
                select: {
                    id: true,
                    referenceNumber: true,
                    status: true,
                    origin: true,
                    destination: true,
                    dispatchDate: true,
                    estimatedArrival: true,
                    company: {
                        select: {
                            name: true,
                        },
                    },
                    _count: {
                        select: {
                            shipments: true,
                        },
                    },
                },
                orderBy: [
                    { updatedAt: 'desc' },
                    { createdAt: 'desc' },
                ],
                take: 4,
            })
            : Promise.resolve([]),

        prisma.shipmentAuditLog.findMany({
            where: canReadAllShipments ? {} : { shipment: { userId: effectiveUserId } },
            select: {
                id: true,
                action: true,
                description: true,
                timestamp: true,
                shipment: {
                    select: {
                        id: true,
                        vehicleYear: true,
                        vehicleMake: true,
                        vehicleModel: true,
                        vehicleVIN: true,
                    },
                },
            },
            orderBy: {
                timestamp: 'desc',
            },
            take: 5,
        }),

        // Containers still in the lifecycle: used for demurrage, stale
        // tracking and missing-document exceptions. Scoped to the viewer.
        prisma.container.findMany({
            where: {
                status: {
                    notIn: ['RELEASED', 'CLOSED'],
                },
                ...(canReadAllShipments
                    ? {}
                    : {
                          shipments: {
                              some: {
                                  userId: effectiveUserId,
                              },
                          },
                      }),
            },
            select: {
                id: true,
                containerNumber: true,
                status: true,
                destinationPort: true,
                estimatedArrival: true,
                actualArrival: true,
                departureDate: true,
                loadingDate: true,
                createdAt: true,
                lastLocationUpdate: true,
                _count: {
                    select: {
                        documents: true,
                    },
                },
                trackingEvents: {
                    select: {
                        eventDate: true,
                    },
                    orderBy: {
                        eventDate: 'desc',
                    },
                    take: 1,
                },
            },
        }),
    ]);

    const buildShipmentLabel = buildVehicleLabel;

    const now = new Date();
    const dispatchExceptions: DashboardExceptionItem[] = shipmentWorkflowRecords
        .filter((shipment) => !shipment.containerId && !shipment.transitId && ['ON_HAND', 'DISPATCHING'].includes(shipment.status))
        .map((shipment) => {
            const startedAt = shipment.dispatch?.dispatchDate ?? shipment.createdAt;
            const ageDays = differenceInWholeDays(startedAt, now);

            return {
                id: `dispatch-${shipment.id}`,
                shipmentId: shipment.id,
                dispatchId: shipment.dispatch?.id,
                vin: shipment.vehicleVIN || undefined,
                type: 'dispatch' as const,
                title: buildShipmentLabel(shipment),
                subtitle: shipment.dispatch?.referenceNumber
                    ? `Dispatch ${shipment.dispatch.referenceNumber}`
                    : 'Awaiting dispatch progress',
                detail: `${ageDays} day${ageDays === 1 ? '' : 's'} in dispatch stage`,
                href: `/dashboard/shipments/${shipment.id}`,
                severityLabel: 'Dispatch aging',
                exceptionKind: 'dispatch' as const,
                ageDays,
            };
        })
        .filter((item) => item.ageDays > DASHBOARD_AGE_THRESHOLDS.dispatchStuckDays)
        .sort((left, right) => right.ageDays - left.ageDays);

    const containerEtaExceptions: DashboardExceptionItem[] = shipmentWorkflowRecords
        .filter((shipment) => shipment.status === 'IN_TRANSIT' && shipment.container && !shipment.transitId)
        .map((shipment) => {
            const eta = shipment.container?.estimatedArrival;
            const overdueDays = eta ? differenceInWholeDays(eta, now) : 0;

            return {
                id: `container-${shipment.id}`,
                shipmentId: shipment.id,
                containerId: shipment.container?.id,
                vin: shipment.vehicleVIN || undefined,
                type: 'container' as const,
                title: buildShipmentLabel(shipment),
                subtitle: shipment.container?.containerNumber
                    ? `Container ${shipment.container.containerNumber}`
                    : 'Container assigned',
                detail: eta
                    ? `ETA ${formatShortDate(eta)} missed by ${overdueDays} day${overdueDays === 1 ? '' : 's'}`
                    : 'No ETA recorded',
                href: shipment.container?.id ? `/dashboard/containers/${shipment.container.id}` : `/dashboard/shipments/${shipment.id}`,
                severityLabel: 'Container ETA risk',
                exceptionKind: 'eta' as const,
                ageDays: overdueDays,
            };
        })
        .filter((item) => item.ageDays > 0)
        .sort((left, right) => right.ageDays - left.ageDays);

    const releasedAwaitingTransitExceptions: DashboardExceptionItem[] = shipmentWorkflowRecords
        .filter((shipment) => shipment.status === 'RELEASED' && !shipment.transitId)
        .map((shipment) => {
            const referenceDate = shipment.container?.actualArrival ?? shipment.container?.estimatedArrival ?? shipment.createdAt;
            const ageDays = differenceInWholeDays(referenceDate, now);

            return {
                id: `released-${shipment.id}`,
                shipmentId: shipment.id,
                containerId: shipment.container?.id,
                vin: shipment.vehicleVIN || undefined,
                type: 'released' as const,
                title: buildShipmentLabel(shipment),
                subtitle: shipment.container?.containerNumber
                    ? `Released from ${shipment.container.containerNumber}`
                    : 'Released and awaiting assignment',
                detail: `${ageDays} day${ageDays === 1 ? '' : 's'} waiting for transit`,
                href: `/dashboard/shipments/${shipment.id}`,
                severityLabel: 'Transit handoff queue',
                exceptionKind: 'released' as const,
                ageDays,
            };
        })
        .filter((item) => item.ageDays > DASHBOARD_AGE_THRESHOLDS.releasedAwaitingTransitDays)
        .sort((left, right) => right.ageDays - left.ageDays);

    const transitOverdueExceptionsByTransit = new Map<string, DashboardExceptionItem>();
    shipmentWorkflowRecords
        .filter((shipment) => shipment.transit && shipment.status !== 'DELIVERED')
        .forEach((shipment) => {
            const transit = shipment.transit;
            if (!transit?.estimatedDelivery || transit.actualDelivery || transit.status === 'DELIVERED') {
                return;
            }

            const overdueDays = differenceInWholeDays(transit.estimatedDelivery, now);
            if (overdueDays <= 0) {
                return;
            }

            const existing = transitOverdueExceptionsByTransit.get(transit.id);
            if (!existing || overdueDays > existing.ageDays) {
                transitOverdueExceptionsByTransit.set(transit.id, {
                    id: `transit-${transit.id}`,
                    transitId: transit.id,
                    shipmentId: shipment.id,
                    vin: shipment.vehicleVIN || undefined,
                    type: 'transit' as const,
                    title: `Transit ${transit.referenceNumber}`,
                    subtitle: buildShipmentLabel(shipment),
                    detail: `Est. delivery ${formatShortDate(transit.estimatedDelivery)} missed by ${overdueDays} day${overdueDays === 1 ? '' : 's'}`,
                    href: `/dashboard/transits/${transit.id}`,
                    severityLabel: 'Delivery overdue',
                exceptionKind: 'transit' as const,
                    ageDays: overdueDays,
                });
            }
        });

    const transitOverdueExceptions = Array.from(transitOverdueExceptionsByTransit.values()).sort(
        (left, right) => right.ageDays - left.ageDays,
    );

    const demurrageExceptions: DashboardExceptionItem[] = [];
    const staleTrackingExceptions: DashboardExceptionItem[] = [];
    const missingDocumentExceptions: DashboardExceptionItem[] = [];

    for (const container of openContainers) {
        const demurrage = getContainerDemurrageInfo({
            status: container.status,
            estimatedArrival: container.estimatedArrival?.toISOString() ?? null,
            actualArrival: container.actualArrival?.toISOString() ?? null,
            destinationPort: container.destinationPort,
        });
        const statusLabel = container.status.replace(/_/g, ' ').toLowerCase();

        if (demurrage.level === 'critical' || demurrage.level === 'warning') {
            demurrageExceptions.push({
                id: `demurrage-${container.id}`,
                containerId: container.id,
                type: 'container',
                title: `Container ${container.containerNumber}`,
                subtitle: container.destinationPort
                    ? `${container.destinationPort} · ${statusLabel}`
                    : statusLabel,
                detail: demurrage.badgeLabel,
                href: `/dashboard/containers/${container.id}`,
                severityLabel: demurrage.level === 'critical' ? 'Demurrage overdue' : 'Demurrage risk',
                exceptionKind: 'demurrage' as const,
                ageDays: Math.max(0, demurrage.daysAtPort),
            });
        }

        const lastSignal = container.trackingEvents[0]?.eventDate ?? container.lastLocationUpdate;
        if (lastSignal && ['LOADED', 'IN_TRANSIT'].includes(container.status)) {
            const staleDays = differenceInWholeDays(lastSignal, now);
            if (staleDays > DASHBOARD_AGE_THRESHOLDS.staleTrackingDays) {
                staleTrackingExceptions.push({
                    id: `stale-${container.id}`,
                    containerId: container.id,
                    type: 'container',
                    title: `Container ${container.containerNumber}`,
                    subtitle: container.destinationPort ?? 'Ocean transit',
                    detail: `No tracking update for ${staleDays} day${staleDays === 1 ? '' : 's'}`,
                    href: `/dashboard/containers/${container.id}`,
                    severityLabel: 'Tracking stale',
                exceptionKind: 'tracking' as const,
                    ageDays: staleDays,
                });
            }
        }

        if (
            container._count.documents === 0 &&
            ['LOADED', 'IN_TRANSIT', 'ARRIVED_PORT', 'CUSTOMS_CLEARANCE'].includes(container.status)
        ) {
            const referenceDate = container.departureDate ?? container.loadingDate ?? container.createdAt;
            const ageDays = differenceInWholeDays(referenceDate, now);
            if (ageDays >= DASHBOARD_AGE_THRESHOLDS.missingDocumentsDays) {
                missingDocumentExceptions.push({
                    id: `docs-${container.id}`,
                    containerId: container.id,
                    type: 'container',
                    title: `Container ${container.containerNumber}`,
                    subtitle: container.destinationPort ?? 'In transit',
                    detail: `No documents uploaded · ${ageDays} day${ageDays === 1 ? '' : 's'} since departure`,
                    href: `/dashboard/containers/${container.id}`,
                    severityLabel: 'Documents missing',
                exceptionKind: 'documents' as const,
                    ageDays,
                });
            }
        }
    }

    // Most urgent first: a fresh demurrage case outranks a years-old
    // document gap. Age only breaks ties inside the same severity.
    const exceptionPriority = (item: DashboardExceptionItem) => {
        const label = item.severityLabel.toLowerCase();
        if (label.includes('demurrage overdue')) return 0;
        if (label.includes('demurrage')) return 1;
        if (label.includes('eta risk')) return 2;
        if (label.includes('delivery overdue')) return 3;
        if (label.includes('tracking stale')) return 4;
        if (label.includes('documents missing')) return 5;
        if (label.includes('transit handoff')) return 6;
        return 7;
    };

    const seenExceptionEntities = new Set<string>();
    const allDashboardExceptions = [
        ...transitOverdueExceptions,
        ...containerEtaExceptions,
        ...releasedAwaitingTransitExceptions,
        ...dispatchExceptions,
        ...demurrageExceptions,
        ...staleTrackingExceptions,
        ...missingDocumentExceptions,
    ]
        .sort((left, right) => exceptionPriority(left) - exceptionPriority(right) || right.ageDays - left.ageDays)
        .filter((item) => {
            const entity = item.containerId ?? item.transitId ?? item.dispatchId ?? item.shipmentId ?? item.id;
            if (seenExceptionEntities.has(entity)) return false;
            seenExceptionEntities.add(entity);
            return true;
        });

    const dashboardExceptions = allDashboardExceptions.slice(0, 8);

    return {
        recentDispatches: recentDispatches.map((dispatch) => ({
            ...dispatch,
            statusLabel: dispatchStatusLabels[dispatch.status] ?? dispatch.status,
        })),
        agingMetrics: {
            dispatchStuckCount: dispatchExceptions.length,
            dispatchThresholdDays: DASHBOARD_AGE_THRESHOLDS.dispatchStuckDays,
            containerPastEtaCount: containerEtaExceptions.length,
            releasedAwaitingTransitCount: releasedAwaitingTransitExceptions.length,
            releasedAwaitingTransitThresholdDays: DASHBOARD_AGE_THRESHOLDS.releasedAwaitingTransitDays,
            transitsOverdueCount: transitOverdueExceptions.length,
            demurrageRiskCount: demurrageExceptions.length,
            staleTrackingCount: staleTrackingExceptions.length,
            missingDocumentsCount: missingDocumentExceptions.length,
            totalExceptions: allDashboardExceptions.length,
            exceptions: dashboardExceptions,
        },
        todayWork: {
            workItems: allDashboardExceptions,
            recentActivity: recentShipmentActivity.map((activity) => ({
                id: activity.id,
                label: activity.action.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (char) => char.toUpperCase()),
                description: activity.description || buildVehicleLabel(activity.shipment),
                href: `/dashboard/shipments/${activity.shipment.id}`,
                timestamp: activity.timestamp.toISOString(),
            })),
        },
    };
}

type DashboardWorkSectionProps = {
    role: string | undefined;
    kpiDataPromise: ReturnType<typeof getDashboardKpiData>;
    workDataPromise: ReturnType<typeof getDashboardWorkData>;
};

// Declared at module scope (not inside DashboardPage) so Suspense sees a
// stable component identity instead of one recreated on every render.
async function DashboardWorkSection({ role, kpiDataPromise, workDataPromise }: DashboardWorkSectionProps) {
    const data = await workDataPromise;
    const kpiData = await kpiDataPromise;

    const attentionCount = data.agingMetrics.totalExceptions;

    return (
        <>
            <div id="dashboard-header">
                <PageHeader
                    title="Dashboard"
                    description="Work that is stuck, late, or at risk. Volume charts live on Analytics."
                    meta={[
                        {
                            label: 'Needs attention',
                            value: (
                                <span className={attentionCount > 0 ? 'text-[var(--error)]' : undefined}>
                                    {attentionCount}
                                </span>
                            ),
                        },
                    ]}
                    actions={
                        <Button href="/dashboard/analytics" variant="outline" size="sm">
                            Analytics
                        </Button>
                    }
                />
            </div>
            <DashboardTodayWork
                variant="queue"
                role={role}
                workItems={data.todayWork.workItems}
                overdueInvoicesCount={kpiData.overdueInvoicesCount}
                pendingInvoicesCount={kpiData.pendingInvoicesCount}
                failedAiJobsCount={kpiData.failedAiJobsCount}
                recentActivity={data.todayWork.recentActivity}
            />
        </>
    );
}

export default async function DashboardPage() {
    const session = await auth();
    const role = session?.user?.role;
    const isCustomer = role === 'user';

    // For customers, show the simplified customer dashboard
    if (isCustomer) {
        return (
            <DashboardSurface className="gap-4 pt-3 pb-6">
                <div id="dashboard-header">
                    <PageHeader
                        title="My Dashboard"
                        description="Shipments in motion and invoices that still need payment."
                    />
                </div>
                <CustomerDashboardSummary role={role} />
            </DashboardSurface>
        );
    }

    const options = {
        canReadAllShipments: hasPermission(role, 'shipments:read_all'),
        canReadAllContainers: hasPermission(role, 'containers:read_all'),
        canReadAllInvoices: hasPermission(role, 'invoices:manage'),
        canManageDispatches: hasPermission(role, 'dispatches:manage'),
    } as const;

    // Fire both phases immediately but don't await them here — each Suspense
    // boundary below streams its own section as soon as its data is ready.
    const kpiDataPromise = getDashboardKpiData(session?.user?.id, options);
    const workDataPromise = getDashboardWorkData(session?.user?.id, options);

    return (
        <DashboardSurface className="gap-4 pt-3 pb-6">
            {/* Header — renders immediately, no data dependency */}
            <Suspense
                fallback={
                    <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--panel)]">
                        <div className="border-b border-[var(--border)] px-4 py-3">
                            <div className="h-4 w-36 animate-pulse rounded bg-[var(--border)]" />
                        </div>
                        {Array.from({ length: 4 }).map((_, index) => (
                            <div key={index} className="border-b border-[var(--border)] px-4 py-3 last:border-b-0">
                                <div className="h-4 w-2/3 animate-pulse rounded bg-[var(--border)]" />
                            </div>
                        ))}
                    </div>
                }
            >
                <DashboardWorkSection role={role} kpiDataPromise={kpiDataPromise} workDataPromise={workDataPromise} />
            </Suspense>
        </DashboardSurface>
    );
}