'use client';
import { formatMoney as formatCurrency } from '@/lib/format';
import { JXBox } from '@/components/design-system/JxCompat';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
  Activity,
  TrendingUp,
  AlertTriangle,
  Package,
  User as UserIcon,
  Layers,
  RefreshCcw,
  Truck,
  HandCoins,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip as ChartTooltip,
  BarChart,
  Bar,
} from 'recharts';
import { 
  PageHeader,
  Breadcrumbs,
  Button, 
  StatsCard, 
  DashboardPageSkeleton
} from '@/components/design-system';

import { DashboardSurface, DashboardPanel, DashboardGrid } from '@/components/dashboard/DashboardSurface';
import ProtectedRoute from '@/components/auth/ProtectedRoute';
import { getDispatchStatusLabel } from '@/lib/dispatch-workflow';

interface SummaryRow {
  totalShipments: number;
  activeShipments: number;
  activeDispatches: number;
  adminUsers: number;
  totalRevenue: number;
  totalDispatchSpend: number;
  overdueInvoices: number;
  activeContainers: number;
}

interface StatusDatum {
  status: string;
  count: number;
}

interface MonthDatum {
  month: string;
  count?: number;
  totalUSD?: number;
}

interface InvoiceStatusDatum {
  status: string;
  count: number;
  totalUSD: number;
}

interface OutstandingInvoice {
  id: string;
  invoiceNumber: string;
  status: string;
  totalUSD: number;
  dueDate: string | null;
}

interface TopCustomer {
  userId: string;
  name: string;
  email: string;
  shipmentCount: number;
  revenue: number;
  lastShipmentAt: string | null;
}

interface AnalyticsPayload {
  summary: SummaryRow;
  shipmentsByStatus: StatusDatum[];
  dispatchesByStatus: StatusDatum[];
  shipmentsByMonth: Array<Required<Pick<MonthDatum, 'month' | 'count'>>>;
  revenueByMonth: Array<Required<Pick<MonthDatum, 'month' | 'totalUSD'>>>;
  dispatchSpendByMonth: Array<Required<Pick<MonthDatum, 'month' | 'totalUSD'>>>;
  invoiceStatusDistribution: InvoiceStatusDatum[];
  outstandingInvoices: OutstandingInvoice[];
  topCustomers: TopCustomer[];
  lastUpdated: string;
}

export default function AnalyticsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const isAdmin = session?.user?.role === 'admin';

  useEffect(() => {
    if (status === 'loading') return;
    if (!session || !isAdmin) {
      router.replace('/dashboard');
      return;
    }

    const fetchAnalytics = async () => {
      try {
        setLoading(true);
        const response = await fetch('/api/analytics');
        if (!response.ok) throw new Error('Failed to load analytics payload.');
        const payload: AnalyticsPayload = await response.json();
        setData(payload);
        setError(null);
      } catch (err: unknown) {
        console.error(err);
        setError(err instanceof Error ? err.message : 'Unexpected analytics error.');
      } finally {
        setLoading(false);
      }
    };

    fetchAnalytics();
  }, [session, status, isAdmin, router]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const response = await fetch('/api/analytics', { cache: 'no-store' });
      if (!response.ok) throw new Error('Unable to refresh analytics.');
      const payload: AnalyticsPayload = await response.json();
      setData(payload);
      setError(null);
    } catch (err: unknown) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Unexpected analytics error.');
    } finally {
      setRefreshing(false);
    }
  };

  const completedDispatches = useMemo(() => {
    return (data?.dispatchesByStatus ?? [])
      .filter((item) => item.status === 'COMPLETED')
      .reduce((total, item) => total + item.count, 0);
  }, [data]);

  const summaryCards = useMemo(() => {
    if (!data?.summary) return [];
    const summary = data.summary;
    return [
      {
        label: 'Shipments',
        value: summary.totalShipments,
        icon: <Package style={{ fontSize: 18 }} />,
        description: 'All shipments recorded',
        variant: 'default' as const,
      },
      {
        label: 'Revenue',
        value: formatCurrency(summary.totalRevenue),
        icon: <TrendingUp style={{ fontSize: 18 }} />,
        description: 'Paid invoices',
        variant: 'success' as const,
      },
      {
        label: 'Dispatch spend',
        value: formatCurrency(summary.totalDispatchSpend),
        icon: <HandCoins style={{ fontSize: 18 }} />,
        description: 'Logged dispatch expenses',
        variant: 'secondary' as const,
      },
      {
        label: 'Completed dispatches',
        value: completedDispatches,
        icon: <Activity style={{ fontSize: 18 }} />,
        description: 'Closed dispatches',
        variant: 'success' as const,
      },
    ];
  }, [completedDispatches, data]);

  const secondaryCards = useMemo(() => {
    if (!data?.summary) return [];
    const summary = data.summary;
    return [
      {
        label: 'Active Shipments',
        value: summary.activeShipments,
        icon: <Activity style={{ fontSize: 18 }} />,
        description: 'Dispatching or in transit',
        variant: 'info' as const,
      },
      {
        label: 'Active Dispatches',
        value: summary.activeDispatches,
        icon: <Truck style={{ fontSize: 18 }} />,
        description: 'Pending to port handoff',
        variant: 'warning' as const,
      },
      {
        label: 'Overdue Invoices',
        value: summary.overdueInvoices,
        icon: <AlertTriangle style={{ fontSize: 18 }} />,
        description: 'Past due date',
        variant: 'error' as const,
      },
      {
        label: 'Active Containers',
        value: summary.activeContainers,
        icon: <Layers style={{ fontSize: 18 }} />,
        description: 'Assigned and active',
        variant: 'warning' as const,
      },
      {
        label: 'Team Admins',
        value: summary.adminUsers,
        icon: <UserIcon style={{ fontSize: 18 }} />,
        description: 'Dashboard access',
        variant: 'secondary' as const,
      },
    ];
  }, [data]);

  if (status === 'loading' || loading) {
    return <DashboardPageSkeleton />;
  }

  if (!session || !isAdmin) {
    return null;
  }

  // Handle error state gracefully, showing error message even if data is null
  if (error && !data) {
    return (
      <ProtectedRoute>
        <DashboardSurface>
          <JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, paddingLeft: '16px', paddingRight: '16px', paddingTop: '16px'}}>
            <Breadcrumbs />
          </JXBox>
        <JXBox padding="none" border={false} style={{marginLeft: '16px', marginRight: '16px', marginTop: '32px', marginBottom: '32px', borderRadius: '16px', border: '1px solid var(--error)', background: 'rgba(var(--error-rgb), 0.08)', padding: '32px', color: 'var(--error)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px'}}>
          <AlertTriangle size={48} />
          <h6 className="text-sm font-semibold">Failed to load analytics</h6>
          <p className="text-sm leading-relaxed">{error}</p>
          <Button variant="outline" onClick={() => window.location.reload()}>
            Retry
          </Button>
        </JXBox>
      </DashboardSurface>
      </ProtectedRoute>
    );
  }

  // If no data and no error, show error state (shouldn't happen but handle gracefully)
  if (!data) {
    return (
      <ProtectedRoute>
        <DashboardSurface>
          <JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, paddingLeft: '16px', paddingRight: '16px', paddingTop: '16px'}}>
            <Breadcrumbs />
          </JXBox>
          <JXBox padding="none" border={false} style={{marginLeft: '16px', marginRight: '16px', marginTop: '32px', marginBottom: '32px', borderRadius: '16px', border: '1px solid var(--error)', background: 'rgba(var(--error-rgb), 0.08)', padding: '32px', color: 'var(--error)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px'}}>
            <AlertTriangle size={48} />
            <h6 className="text-sm font-semibold">No data available</h6>
            <p className="text-sm leading-relaxed">Unable to load analytics data. Please try refreshing the page.</p>
            <Button variant="outline" onClick={handleRefresh}>
              Refresh
            </Button>
          </JXBox>
        </DashboardSurface>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute>
      <DashboardSurface>
        <PageHeader
          showBreadcrumbs
          title="Analytics"
          description="Volume and revenue. Stuck work stays on the dashboard queue."
          actions={
            <Button
              variant="outline"
              size="sm"
              icon={<RefreshCcw size={14} />}
              onClick={handleRefresh}
              disabled={refreshing}
            >
              Refresh
            </Button>
          }
        />

      {error && (
        <JXBox padding="none" border={false} style={{borderRadius: '16px', border: '1px solid var(--error)', background: 'rgba(var(--error-rgb), 0.08)', paddingLeft: '20px', paddingRight: '20px', paddingTop: '12px', paddingBottom: '12px', color: 'var(--error)'}} className="mx-4 md:mx-6">
          {error}
        </JXBox>
      )}

      <DashboardGrid className="grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map((card) => (
          <StatsCard
            key={card.label}
            icon={card.icon}
            title={card.label}
            value={card.value}
            subtitle={card.description}
            variant={card.variant}
            size="md"
          />
        ))}
      </DashboardGrid>

      <DashboardGrid className="lg:grid-cols-2">
        <DashboardPanel title="Shipment volume" description="Six month rolling window" fullHeight>
          <JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, height: '300px', width: '100%'}}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.shipmentsByMonth || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="month" stroke="var(--text-secondary)" tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} stroke="var(--text-secondary)" tickLine={false} axisLine={false} />
                <ChartTooltip contentStyle={{ backgroundColor: 'var(--panel)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text-primary)' }} />
                <Line type="monotone" dataKey="count" stroke="var(--accent-gold)" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          </JXBox>
        </DashboardPanel>

        <DashboardPanel title="Dispatch status mix" description="Current workflow distribution" fullHeight>
          <div className="flex flex-col gap-2">
            {(data.dispatchesByStatus || []).map((item) => (
              <div
                key={item.status}
                className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2.5"
              >
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  {getDispatchStatusLabel(item.status)}
                </p>
                <p className="text-sm font-semibold tabular-nums text-[var(--text-primary)]">{item.count}</p>
              </div>
            ))}
            {(data.dispatchesByStatus || []).length === 0 && (
              <p className="text-sm text-[var(--text-secondary)]">No dispatch activity recorded yet.</p>
            )}
          </div>
        </DashboardPanel>

        <DashboardPanel title="Revenue (USD)" description="Paid invoices (six months)" fullHeight>
          <JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, height: '300px', width: '100%'}}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.revenueByMonth || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="month" stroke="var(--text-secondary)" tickLine={false} axisLine={false} />
                <YAxis tickFormatter={(value) => `${Math.round(value / 1000)}k`} stroke="var(--text-secondary)" tickLine={false} axisLine={false} />
                <ChartTooltip
                  contentStyle={{ backgroundColor: 'var(--panel)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text-primary)' }}
                  formatter={(value) => formatCurrency(Number(value ?? 0))}
                />
                <Bar dataKey="totalUSD" fill="var(--accent-gold)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </JXBox>
        </DashboardPanel>

        <DashboardPanel title="Dispatch spend (USD)" description="Dispatch expenses over six months" fullHeight>
          <JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, height: '300px', width: '100%'}}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.dispatchSpendByMonth || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="month" stroke="var(--text-secondary)" tickLine={false} axisLine={false} />
                <YAxis tickFormatter={(value) => `${Math.round(value / 1000)}k`} stroke="var(--text-secondary)" tickLine={false} axisLine={false} />
                <ChartTooltip
                  contentStyle={{ backgroundColor: 'var(--panel)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text-primary)' }}
                  formatter={(value) => formatCurrency(Number(value ?? 0))}
                />
                <Bar dataKey="totalUSD" fill="var(--warning)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </JXBox>
        </DashboardPanel>

      </DashboardGrid>

      <DashboardGrid className="grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
        {secondaryCards.map((card) => (
          <StatsCard
            key={card.label}
            icon={card.icon}
            title={card.label}
            value={card.value}
            subtitle={card.description}
            variant={card.variant}
            size="sm"
          />
        ))}
      </DashboardGrid>
    </DashboardSurface>
    </ProtectedRoute>
  );
}