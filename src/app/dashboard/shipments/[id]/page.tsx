'use client';

import { formatMoney } from '@/lib/format';

import { Suspense, useCallback, useEffect, useMemo, useState, useRef } from 'react';
import Image from 'next/image';
import { useSession } from 'next-auth/react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import ProtectedRoute from '@/components/auth/ProtectedRoute';
import { DashboardSurface, DashboardPanel } from '@/components/dashboard/DashboardSurface';
import { Button, DetailPageSkeleton, StatusBadge } from '@/components/design-system';
import {
  ArrowLeft,
  FileText,
  Image as ImageIcon,
  PenLine,
  Radio,
} from 'lucide-react';
import { MoreVertical } from 'lucide-react';
import { Breadcrumbs, CopyButton, toast } from '@/components/design-system';
import { openUniversalShipmentExport } from '@/components/shipments/UniversalShipmentExportModal';
import ShipmentMilestoneStepper from '@/components/shipments/ShipmentMilestoneStepper';
import ShipmentLiveMapPanel from '@/components/shipments/ShipmentLiveMapPanel';

import ShipmentDetailOverlays from '@/components/shipments/ShipmentDetailOverlays';
import ShipmentActivityTab from '@/components/shipments/ShipmentActivityTab';
import ShipmentCustomerTab from '@/components/shipments/ShipmentCustomerTab';
import ShipmentCompanyGetpassTab from '@/components/shipments/ShipmentCompanyGetpassTab';
import ShipmentCompanyLedgerTab from '@/components/shipments/ShipmentCompanyLedgerTab';
import ShipmentDamagesTab from '@/components/shipments/ShipmentDamagesTab';
import ShipmentDetailsTab from '@/components/shipments/ShipmentDetailsTab';
import ShipmentBillingTab from '@/components/shipments/ShipmentBillingTab';
import ShipmentDocumentsTab from '@/components/shipments/ShipmentDocumentsTab';
import ShipmentFinancialsTab from '@/components/shipments/ShipmentFinancialsTab';
import ShipmentNextActionPanel from '@/components/shipments/ShipmentNextActionPanel';
import ShipmentOverviewTab from '@/components/shipments/ShipmentOverviewTab';
import ShipmentPhotosTab from '@/components/shipments/ShipmentPhotosTab';
import ShipmentTimelineTab from '@/components/shipments/ShipmentTimelineTab';
import ShipmentMobileDetail from '@/components/shipments/ShipmentMobileDetail';
import { downloadShipmentInvoicePDF } from '@/lib/utils/generateShipmentInvoicePDF';
import { downloadReleaseTokenPDF } from '@/lib/utils/generateReleaseTokenPDF';
import { hasAnyPermission, hasPermission, isInternalUser, normalizeRole } from '@/lib/rbac';
import { getShipmentWorkflowStage } from '@/lib/shipment-workflow-stage';
import type {
  AvailableDispatchOption,
  AvailableTransitOption,
  ClassifiedExpenseSource,
  ComparisonTransactionWithDrillDown,
  ExpenseActionContext,
  ExpenseSourceFilter,
  LinkedCompanyLedgerEntry,
  Shipment,
  ShipmentPhotoLightboxState,
  StatusColors,
} from '@/components/shipments/shipment-detail-types';

/** Subset of ledger-entry metadata this page reads. */
type LedgerEntryMetadata = {
  isExpense?: boolean | string;
  expenseSource?: string;
  isContainerExpense?: boolean | string;
  dispatchId?: string;
  transitId?: string;
  isShipmentPurchasePrice?: boolean;
  linkedUserExpenseEntryId?: string;
  linkedCompanyLedgerEntryId?: string;
  reference?: string;
  invoiceNumber?: string;
  invoiceId?: string;
  invoiceStatus?: string;
  settled?: boolean;
  isSettled?: boolean;
  pendingInvoice?: boolean;
};

function RelativeMenu({
  anchorEl,
  onClose,
  children,
}: {
  anchorEl: HTMLElement | null;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!anchorEl) return;
    const handleDown = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) onClose();
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("mousedown", handleDown);
    window.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleDown);
      window.removeEventListener("keydown", handleKey);
    };
  }, [anchorEl, onClose]);
  if (!anchorEl) return null;
  return (
    <div
      ref={panelRef}
      role="menu"
      className="absolute right-0 top-full z-[1050] mt-1.5 min-w-[200px] rounded-lg border border-[var(--border)] bg-[var(--panel)] py-1 shadow-[0_8px_32px_rgba(var(--text-primary-rgb),0.12)]"
    >
      {children}
    </div>
  );
}

function RelativeMenuItem( {
  onClick,
  children,
  danger = false,
  disabled = false,
}: {
  onClick?: () => void;
  children: React.ReactNode;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <Button
      type="button"
      role="menuitem"
      variant="ghost"
      onClick={onClick}
      disabled={disabled}
      className={[
        "!flex !h-auto !w-full !justify-start !rounded-none !px-4 !py-2.5 !text-left !text-[0.875rem] !font-normal transition-colors disabled:opacity-50",
        danger
          ? "!text-[var(--error)] hover:!bg-[rgba(var(--error-rgb),0.1)]"
          : "!text-[var(--text-primary)] hover:!bg-[rgba(var(--border-rgb),0.4)]",
      ].join(" ")}
    >
      {children}
    </Button>
  );
}

const statusColors: Record<string, StatusColors> = {
  'ON_HAND': { bg: 'rgba(var(--accent-gold-rgb), 0.15)', text: 'var(--accent-gold)', border: 'rgba(var(--accent-gold-rgb), 0.4)' },
  'IN_TRANSIT': { bg: 'rgba(var(--accent-gold-rgb), 0.15)', text: 'var(--accent-gold)', border: 'rgba(var(--accent-gold-rgb), 0.4)' },
  'DELIVERED': { bg: 'rgba(var(--success-rgb), 0.15)', text: 'var(--success-dark)', border: 'rgba(var(--success-rgb), 0.4)' },
  'CANCELLED': { bg: 'rgba(var(--error-rgb), 0.15)', text: 'var(--error)', border: 'rgba(var(--error-rgb), 0.4)' },
};

const containerStatusColors: Record<string, StatusColors> = {
  'CREATED': { bg: 'rgba(var(--text-secondary-rgb), 0.12)', text: 'var(--text-secondary)', border: 'rgba(var(--text-secondary-rgb), 0.35)' },
  'WAITING_FOR_LOADING': { bg: 'rgba(var(--warning-rgb), 0.15)', text: 'var(--warning-dark)', border: 'rgba(var(--warning-rgb), 0.4)' },
  'LOADED': { bg: 'rgba(var(--info-rgb), 0.15)', text: 'var(--info-dark)', border: 'rgba(var(--info-rgb), 0.4)' },
  'IN_TRANSIT': { bg: 'rgba(var(--info-rgb), 0.15)', text: 'var(--info-dark)', border: 'rgba(var(--info-rgb), 0.4)' },
  'ARRIVED_PORT': { bg: 'rgba(var(--success-rgb), 0.15)', text: 'var(--success-dark)', border: 'rgba(var(--success-rgb), 0.4)' },
  'CUSTOMS_CLEARANCE': { bg: 'rgba(var(--warning-rgb), 0.15)', text: 'var(--warning-dark)', border: 'rgba(var(--warning-rgb), 0.4)' },
  'RELEASED': { bg: 'rgba(var(--success-rgb), 0.15)', text: 'var(--success-dark)', border: 'rgba(var(--success-rgb), 0.4)' },
  'CLOSED': { bg: 'rgba(var(--text-secondary-rgb), 0.12)', text: 'var(--text-secondary)', border: 'rgba(var(--text-secondary-rgb), 0.35)' },
};

const shipmentTabSlugs = [
  'overview',
  'map',
  'timeline',
  'photos',
  'documents',
  'financials',
  'billing',
  'damages',
  'details',
  'activity',
  'customer',
  'company-getpass',
  'company-ledger',
];

function TabPanel({ children, value, index }: { children: React.ReactNode; value: number; index: number }) {
  return (
    <div role="tabpanel" hidden={value !== index} id={`shipment-tabpanel-${index}`} aria-labelledby={`shipment-tab-${index}`}>
      {value === index ? children : null}
    </div>
  );
}

const expenseSourceLabels: Record<ClassifiedExpenseSource, string> = {
  SHIPMENT: 'Shipping',
  DISPATCH: 'Dispatch',
  TRANSIT: 'Transit',
};

const expenseSourceDescriptions: Record<ClassifiedExpenseSource, string> = {
  SHIPMENT: 'Container or shipment-stage recovery',
  DISPATCH: 'Origin yard to port movement',
  TRANSIT: 'Destination delivery leg',
};

const expenseSourceStyles: Record<ClassifiedExpenseSource, StatusColors> = {
  SHIPMENT: { bg: 'rgba(var(--info-rgb), 0.12)', text: 'var(--info-dark)', border: 'rgba(var(--info-rgb), 0.28)' },
  DISPATCH: { bg: 'rgba(var(--warning-rgb), 0.14)', text: 'var(--warning-dark)', border: 'rgba(var(--warning-rgb), 0.32)' },
  TRANSIT: { bg: 'rgba(var(--accent-gold-rgb), 0.14)', text: 'var(--accent-gold-text)', border: 'rgba(var(--accent-gold-rgb), 0.3)' },
};

function classifyExpenseSource(metadata: Record<string, unknown>): ClassifiedExpenseSource {
  const explicitSource = typeof metadata.expenseSource === 'string' ? metadata.expenseSource.toUpperCase() : undefined;

  if (explicitSource === 'DISPATCH' || explicitSource === 'TRANSIT' || explicitSource === 'SHIPMENT') {
    return explicitSource;
  }

  if (typeof metadata.dispatchId === 'string' && metadata.dispatchId) {
    return 'DISPATCH';
  }

  if (typeof metadata.transitId === 'string' && metadata.transitId) {
    return 'TRANSIT';
  }

  return 'SHIPMENT';
}

function formatShortDate(value: string | null | undefined) {
  if (!value) return 'Not set';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not set';
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
}

function ShipmentDetailPageContent() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session } = useSession();
  const [shipment, setShipment] = useState<Shipment | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [failedPhotoUrl, setFailedPhotoUrl] = useState<string | null>(null);
  const [arrivalPhotos, setArrivalPhotos] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<Array<{ name: string; progress: number }>>([]);
  const [lightbox, setLightbox] = useState<ShipmentPhotoLightboxState>(null);
  const [downloading, setDownloading] = useState(false);
  const [tabState, setActiveTab] = useState(0);
  const [openAssignDispatch, setOpenAssignDispatch] = useState(false);
  const [openAssignTransit, setOpenAssignTransit] = useState(false);
  const [dispatchIdToAssign, setDispatchIdToAssign] = useState('');
  const [transitIdToAssign, setTransitIdToAssign] = useState('');
  const [releaseTokenToAssign, setReleaseTokenToAssign] = useState('');
  const [showReleaseToken, setShowReleaseToken] = useState(false);  const [availableDispatches, setAvailableDispatches] = useState<AvailableDispatchOption[]>([]);
  const [loadingDispatches, setLoadingDispatches] = useState(false);
  const [availableTransits, setAvailableTransits] = useState<AvailableTransitOption[]>([]);
  const [loadingTransits, setLoadingTransits] = useState(false);
  const [assigningDispatch, setAssigningDispatch] = useState(false);
  const [assigningTransit, setAssigningTransit] = useState(false);
  const [creatingReleaseToken, setCreatingReleaseToken] = useState(false);
  const [headerMenuAnchor, setHeaderMenuAnchor] = useState<null | HTMLElement>(null);
  const [expenseAction, setExpenseAction] = useState<ExpenseActionContext | null>(null);
  const [expenseSourceFilter, setExpenseSourceFilter] = useState<ExpenseSourceFilter>('ALL');
  const [deletingExpenseId, setDeletingExpenseId] = useState<string | null>(null);

  // The tab is mirrored in the URL (?tab=slug); derive it during render
  // instead of syncing it into state from an effect.
  const tabFromUrl = searchParams.get('tab');
  const urlTabIndex = tabFromUrl ? shipmentTabSlugs.indexOf(tabFromUrl) : -1;
  const activeTab = urlTabIndex >= 0 ? urlTabIndex : tabState;

  // Keep the selected tab visible inside the horizontally scrollable tab strip.
  useEffect(() => {
    document.getElementById(`shipment-tab-${activeTab}`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [activeTab]);

  const fetchShipment = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/shipments/${params.id}`, { cache: 'no-store' });
      const data = await response.json();

      if (response.ok) {
        setShipment(data.shipment);
        setArrivalPhotos(data.shipment.arrivalPhotos || []);
      } else {
        setError(data.message || 'Failed to load shipment');
      }
    } catch (error) {
      console.error('Error fetching shipment:', error);
      setError('An error occurred while loading the shipment');
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  const refreshShipmentPage = useCallback(async () => {
    await fetchShipment();
    router.refresh();
  }, [fetchShipment, router]);

  useEffect(() => {
    // Fetching an async resource; state updates happen in the promise callbacks.
    void (async () => {
      try {
        const response = await fetch(`/api/shipments/${params.id}`, { cache: 'no-store' });
        const data = await response.json();
        if (response.ok) {
          setShipment(data.shipment);
          setArrivalPhotos(data.shipment.arrivalPhotos || []);
        } else {
          setError(data.message || 'Failed to load shipment');
        }
      } catch (error) {
        console.error('Error fetching shipment:', error);
        setError('An error occurred while loading the shipment');
      } finally {
        setLoading(false);
      }
    })();
  }, [params.id]);

  useEffect(() => {
    if (!openAssignDispatch) return;

    let cancelled = false;

    const fetchDispatches = async () => {
      try {
        setLoadingDispatches(true);
        const response = await fetch('/api/dispatches?all=true');
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Failed to load dispatches');
        if (cancelled) return;
        const openDispatches: AvailableDispatchOption[] = (data.dispatches || []).filter(
          (dispatch: AvailableDispatchOption) => dispatch.status !== 'COMPLETED' && dispatch.status !== 'CANCELLED'
        );
        setAvailableDispatches(openDispatches);
        setDispatchIdToAssign((current) =>
          current && openDispatches.some((dispatch) => dispatch.id === current)
            ? current
            : (openDispatches[0]?.id ?? '')
        );
      } catch (error) {
        if (cancelled) return;
        console.error('Error fetching dispatches:', error);
        toast.error('Failed to load dispatches');
      } finally {
        if (!cancelled) setLoadingDispatches(false);
      }
    };

    void fetchDispatches();

    return () => {
      cancelled = true;
    };
  }, [openAssignDispatch]);

  useEffect(() => {
    if (!openAssignTransit) return;

    let cancelled = false;

    const fetchTransits = async () => {
      try {
        setLoadingTransits(true);
        const response = await fetch('/api/transits');
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Failed to load transits');
        if (cancelled) return;
        const openTransits: AvailableTransitOption[] = (data.transits || []).filter(
          (transit: AvailableTransitOption) => transit.status !== 'DELIVERED' && transit.status !== 'CANCELLED'
        );
        setAvailableTransits(openTransits);
        setTransitIdToAssign((current) =>
          current && openTransits.some((transit) => transit.id === current)
            ? current
            : (openTransits[0]?.id ?? '')
        );
      } catch (error) {
        if (cancelled) return;
        console.error('Error fetching transits:', error);
        toast.error('Failed to load transits');
      } finally {
        if (!cancelled) setLoadingTransits(false);
      }
    };

    void fetchTransits();

    return () => {
      cancelled = true;
    };
  }, [openAssignTransit]);

  const openLightbox = (images: string[], index: number, title: string) => {
    if (!images.length) return;
    setLightbox({ images, index, title });
  };

  const downloadPhoto = async (url: string, index: number) => {
    const title = lightbox?.title ?? 'photo';
    const filename = `${title.replace(/\s+/g, '-')}-${index + 1}.jpg`;
    try {
      setDownloading(true);
      const response = await fetch(`/api/photos/download?url=${encodeURIComponent(url)}`);
      if (!response.ok) throw new Error('Download failed');
      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(downloadUrl);
    } catch (error) {
      console.error('Error downloading photo:', error);
      toast.error('Failed to download photo', { description: 'Please try again' });
    } finally {
      setDownloading(false);
    }
  };

  const downloadAllPhotos = async (urls: string[], label: string) => {
    try {
      setDownloading(true);
      const response = await fetch('/api/photos/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photos: urls, filename: `${label.replace(/\s+/g, '-')}-photos.zip` }),
      });
      if (!response.ok) throw new Error('Download failed');
      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = `${label.replace(/\s+/g, '-')}-photos.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(downloadUrl);
    } catch (error) {
      console.error('Error downloading photos:', error);
      toast.error('Failed to download photos', { description: 'Please try again' });
    } finally {
      setDownloading(false);
    }
  };

  const handleDeleteExpense = async (entryId: string) => {
    if (!confirm('Delete this expense? This will reverse the transaction from both the customer and company ledger.')) return;
    try {
      setDeletingExpenseId(entryId);
      const response = await fetch(`/api/ledger/${entryId}`, { method: 'DELETE' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to delete expense');
      toast.success('Expense deleted', { description: 'Ledger entries reversed successfully' });
      void refreshShipmentPage();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to delete expense');
    } finally {
      setDeletingExpenseId(null);
    }
  };

  const handleDeleteComparisonTransaction = async (transaction: ComparisonTransactionWithDrillDown) => {
    try {
      setDeletingExpenseId(transaction.id);

      let response: Response;
      if (transaction.source === 'COMPANY') {
        const metadata = (transaction.companyLedgerEntry.metadata ?? {}) as Record<string, unknown>;
        const linkedUserExpenseId = typeof metadata.linkedUserExpenseEntryId === 'string'
          ? metadata.linkedUserExpenseEntryId
          : typeof transaction.companyLedgerEntry.reference === 'string' &&
            transaction.companyLedgerEntry.reference.startsWith('shipment-expense:')
          ? transaction.companyLedgerEntry.reference.replace('shipment-expense:', '')
          : null;

        if (linkedUserExpenseId) {
          response = await fetch(`/api/ledger/${linkedUserExpenseId}`, { method: 'DELETE' });
        } else {
          response = await fetch(`/api/finance/companies/ledger/${transaction.companyLedgerEntry.id}`, {
            method: 'DELETE',
          });
        }
      } else {
        response = await fetch(`/api/ledger/${transaction.userLedgerEntryId}`, { method: 'DELETE' });
      }

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || data.message || 'Failed to delete transaction');
      }

      toast.success('Transaction deleted', {
        description: 'Ledger entries reversed and balances recalculated successfully',
      });
      void refreshShipmentPage();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to delete transaction');
      throw error;
    } finally {
      setDeletingExpenseId(null);
    }
  };

  const handleUpdateComparisonTransaction = async (
    transaction: ComparisonTransactionWithDrillDown,
    updates: { description?: string; reference?: string | null; notes?: string | null; invoiceNumber?: string | null }
  ) => {
    try {
      let response: Response;
      if (transaction.source === 'COMPANY') {
        const metadata = (transaction.companyLedgerEntry.metadata ?? {}) as Record<string, unknown>;
        response = await fetch(`/api/finance/companies/ledger/${transaction.companyLedgerEntry.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            description: updates.description,
            reference: updates.reference,
            notes: updates.notes,
            metadata: {
              ...metadata,
              ...(updates.invoiceNumber ? { invoiceNumber: updates.invoiceNumber } : {}),
            },
          }),
        });
      } else {
        const metadata = (transaction.metadata ?? {}) as Record<string, unknown>;
        response = await fetch(`/api/ledger/${transaction.userLedgerEntryId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            description: updates.description,
            notes: updates.notes,
            metadata: {
              ...metadata,
              ...(updates.reference ? { reference: updates.reference } : {}),
              ...(updates.invoiceNumber ? { invoiceNumber: updates.invoiceNumber } : {}),
            },
          }),
        });
      }

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to update transaction');
      }

      toast.success('Transaction updated');
      void refreshShipmentPage();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to update transaction');
      throw error;
    }
  };

  const handleLinkTransactions = async (companyEntryId: string, customerEntryId: string) => {
    try {
      const comp = companyLedgerEntries.find((c) => c.id === companyEntryId);
      const compMeta = (comp?.metadata ?? {}) as Record<string, unknown>;

      const userEntry = (shipment?.ledgerEntries || []).find((u) => u.id === customerEntryId);
      const userMeta = (userEntry?.metadata ?? {}) as Record<string, unknown>;

      const compRes = await fetch(`/api/finance/companies/ledger/${companyEntryId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          metadata: {
            ...compMeta,
            linkedUserExpenseEntryId: customerEntryId,
          },
        }),
      });

      if (!compRes.ok) {
        const data = await compRes.json();
        throw new Error(data.error || 'Failed to link company entry');
      }

      const userRes = await fetch(`/api/ledger/${customerEntryId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          metadata: {
            ...userMeta,
            linkedCompanyLedgerEntryId: companyEntryId,
          },
        }),
      });

      if (!userRes.ok) {
        const data = await userRes.json();
        throw new Error(data.error || 'Failed to link customer entry');
      }

      toast.success('Transactions matched and linked', {
        description: 'Cost and revenue are now paired for leg-by-leg reconciliation.',
      });
      void refreshShipmentPage();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to link transactions');
      throw error;
    }
  };

  const handleUnlinkTransactions = async (companyEntryId: string, customerEntryId: string) => {
    try {
      const comp = companyLedgerEntries.find((c) => c.id === companyEntryId);
      const compMeta = { ...((comp?.metadata ?? {}) as Record<string, unknown>) };
      delete compMeta.linkedUserExpenseEntryId;

      const userEntry = (shipment?.ledgerEntries || []).find((u) => u.id === customerEntryId);
      const userMeta = { ...((userEntry?.metadata ?? {}) as Record<string, unknown>) };
      delete userMeta.linkedCompanyLedgerEntryId;

      await fetch(`/api/finance/companies/ledger/${companyEntryId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ metadata: compMeta }),
      });

      await fetch(`/api/ledger/${customerEntryId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ metadata: userMeta }),
      });

      toast.success('Transactions unlinked');
      void refreshShipmentPage();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to unlink transactions');
      throw error;
    }
  };

  const handleBatchDeleteTransactions = async (transactionsToDelete: ComparisonTransactionWithDrillDown[]) => {
    if (!transactionsToDelete.length) return;
    try {
      for (const t of transactionsToDelete) {
        if (t.source === 'COMPANY') {
          const metadata = (t.companyLedgerEntry.metadata ?? {}) as Record<string, unknown>;
          const linkedUserExpenseId = typeof metadata.linkedUserExpenseEntryId === 'string'
            ? metadata.linkedUserExpenseEntryId
            : typeof t.companyLedgerEntry.reference === 'string' &&
              t.companyLedgerEntry.reference.startsWith('shipment-expense:')
            ? t.companyLedgerEntry.reference.replace('shipment-expense:', '')
            : null;

          if (linkedUserExpenseId) {
            await fetch(`/api/ledger/${linkedUserExpenseId}`, { method: 'DELETE' });
          } else {
            await fetch(`/api/finance/companies/ledger/${t.companyLedgerEntry.id}`, { method: 'DELETE' });
          }
        } else {
          await fetch(`/api/ledger/${t.userLedgerEntryId}`, { method: 'DELETE' });
        }
      }
      toast.success(`Deleted ${transactionsToDelete.length} transactions successfully`);
      void refreshShipmentPage();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to delete selected transactions');
      throw error;
    }
  };

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to delete this shipment?')) {
      return;
    }

    try {
      const response = await fetch(`/api/shipments/${params.id}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        router.push('/dashboard/shipments');
      } else {
        const data = await response.json();
        toast.error('Failed to delete shipment', data.message || 'Please try again');
      }
    } catch (error) {
      console.error('Error deleting shipment:', error);
      toast.error('Failed to delete shipment', { description: 'An error occurred. Please try again' });
    }
  };

  const formatStatus = (status: string) => {
    return status.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, l => l.toUpperCase());
  };

  const openAssignTransitDialog = () => {
    // Seed the release token from this shipment so the operator does not have to
    // copy/paste it (the server still verifies it on submit).
    setReleaseTokenToAssign(shipment?.releaseToken || '');
    setTransitIdToAssign('');
    setOpenAssignTransit(true);
  };

  const handleAssignTransit = async () => {
    if (!transitIdToAssign.trim()) {
      toast.error('Select a transit');
      return;
    }

    if (!releaseTokenToAssign.trim()) {
      toast.error('Release token is required');
      return;
    }

    try {
      setAssigningTransit(true);
      const response = await fetch(`/api/transits/${transitIdToAssign}/shipments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ shipmentId: params.id, releaseToken: releaseTokenToAssign.trim() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to assign transit');
      toast.success('Shipment assigned to transit');
      setOpenAssignTransit(false);
      setTransitIdToAssign('');
      setReleaseTokenToAssign('');
      await fetchShipment();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to assign transit');
    } finally {
      setAssigningTransit(false);
    }
  };

  const handleAssignDispatch = async () => {
    if (!dispatchIdToAssign.trim()) {
      toast.error('Dispatch is required');
      return;
    }

    try {
      setAssigningDispatch(true);
      const response = await fetch(`/api/dispatches/${dispatchIdToAssign}/shipments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ shipmentId: params.id }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to assign dispatch');
      toast.success('Shipment assigned to dispatch');
      setOpenAssignDispatch(false);
      setDispatchIdToAssign('');
      await fetchShipment();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to assign dispatch');
    } finally {
      setAssigningDispatch(false);
    }
  };

  const handleGenerateReleaseToken = async () => {
    if (!shipment) return;

    try {
      setCreatingReleaseToken(true);
      const response = await fetch(`/api/shipments/${shipment.id}/release-token`, {
        method: 'POST',
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to generate release token');
      }

      setShipment((prev) =>
        prev
          ? {
              ...prev,
              releaseToken: data.shipment.releaseToken,
              releaseTokenCreatedAt: data.shipment.releaseTokenCreatedAt,
            }
          : prev
      );

      toast.success('Release token generated');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to generate release token');
    } finally {
      setCreatingReleaseToken(false);
    }
  };

  const handleRemoveFromTransit = async () => {
    if (!shipment?.transitId || !confirm('Remove this shipment from its transit?')) return;
    try {
      const response = await fetch(`/api/transits/${shipment.transitId}/shipments?shipmentId=${shipment.id}`, { method: 'DELETE' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to remove from transit');
      toast.success('Removed from transit');
      await fetchShipment();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to remove from transit');
    }
  };

  const handleRemoveFromDispatch = async () => {
    if (!shipment?.dispatchId || !confirm('Remove this shipment from its dispatch?')) return;
    try {
      const response = await fetch(`/api/dispatches/${shipment.dispatchId}/shipments?shipmentId=${shipment.id}`, { method: 'DELETE' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to remove from dispatch');
      toast.success('Removed from dispatch');
      await fetchShipment();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to remove from dispatch');
    }
  };

  const handleDownloadReceipt = async () => {
    if (!shipment) return;
    
    try {
        const expenses = shipment.ledgerEntries
            .filter((e) => {
              if (e.type !== 'DEBIT') return false;
              const metadata = (e.metadata ?? {}) as Record<string, unknown>;
              const isExpense = metadata.isExpense === true || metadata.isExpense === 'true';
              const expenseSource = typeof metadata.expenseSource === 'string' ? metadata.expenseSource.toUpperCase() : undefined;
              const isContainerExpense = metadata.isContainerExpense === true || metadata.isContainerExpense === 'true';
              return (isExpense || expenseSource === 'SHIPMENT') && !isContainerExpense;
            })
            .map(e => ({
                description: e.description,
                amount: e.amount,
                metadata: e.metadata as LedgerEntryMetadata | undefined
            }));

        const invoiceData = {
            invoiceNumber: `RECEIPT-${shipment.vehicleVIN?.slice(-6) || shipment.id.slice(0,6)}-${new Date().toISOString().split('T')[0].replace(/-/g, '')}`,
            date: new Date().toISOString(),
            shipment: {
                ...shipment,
                user: {
                    ...shipment.user,
                    address: null,
                    city: null,
                    country: null
                }
            },
            expenses: expenses
        };

        downloadShipmentInvoicePDF(invoiceData);
        toast.success('Receipt downloaded');
    } catch (error) {
        console.error('Error generating receipt:', error);
        toast.error('Failed to generate receipt');
    }
  };

  const handleDownloadReleaseToken = () => {
    if (!shipment) {
      toast.error('Shipment is not loaded yet');
      return;
    }

    if (!shipment.releaseToken) {
      toast.error('Generate release token first');
      return;
    }

    try {
      downloadReleaseTokenPDF({
        id: shipment.id,
        serviceType: shipment.serviceType,
        vehicleType: shipment.vehicleType,
        vehicleMake: shipment.vehicleMake,
        vehicleModel: shipment.vehicleModel,
        vehicleYear: shipment.vehicleYear,
        vehicleVIN: shipment.vehicleVIN,
        vehicleColor: shipment.vehicleColor,
        lotNumber: shipment.lotNumber,
        auctionName: shipment.auctionName,
        hasKey: shipment.hasKey,
        hasTitle: shipment.hasTitle,
        titleStatus: shipment.titleStatus,
        price: shipment.price,
        insuranceValue: shipment.insuranceValue,
        paymentStatus: shipment.paymentStatus,
        paymentMode: shipment.paymentMode,
        releaseToken: shipment.releaseToken,
        releaseTokenCreatedAt: shipment.releaseTokenCreatedAt,
        container: shipment.container
          ? {
              containerNumber: shipment.container.containerNumber,
              loadingPort: shipment.container.loadingPort,
              destinationPort: shipment.container.destinationPort,
            }
          : null,
        user: {
          name: shipment.user.name,
          email: shipment.user.email,
          phone: shipment.user.phone,
          address: shipment.user.address,
          city: shipment.user.city,
          country: shipment.user.country,
        },
      });
      toast.success('Release token PDF downloaded');
    } catch (error) {
      console.error('Error generating release token PDF:', error);
      toast.error('Failed to generate release token PDF');
    }
  };

  /** Upload multiple arrival photo files, tracking per-file progress */
  const handleArrivalPhotosUpload = async (files: File[]) => {
    if (!files.length) return;
    setUploading(true);

    // Initialise progress items
    const initialProgress = files.map(f => ({ name: f.name, progress: 0 }));
    setUploadProgress(initialProgress);

    const uploadedUrls: string[] = [];

    for (let i = 0; i < files.length; i++) {
      try {
        const formData = new FormData();
        formData.append('file', files[i]);
        const response = await fetch('/api/upload', { method: 'POST', body: formData });
        if (response.ok) {
          const result = await response.json();
          uploadedUrls.push(result.url as string);
          setUploadProgress(prev => prev.map((p, idx) => idx === i ? { ...p, progress: 100 } : p));
        } else {
          const err = await response.json();
          throw new Error((err as { message?: string }).message || 'Upload failed');
        }
      } catch (err) {
        console.error('Error uploading file:', err);
        setUploadProgress(prev => prev.map((p, idx) => idx === i ? { ...p, progress: -1 } : p));
        toast.error(`Failed to upload ${files[i].name}`);
      }
    }

    if (uploadedUrls.length > 0) {
      try {
        const response = await fetch(`/api/shipments/${params.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ arrivalPhotos: uploadedUrls }),
        });
        if (response.ok) {
          const data = await response.json();
          setShipment(data.shipment);
          setArrivalPhotos((data.shipment as { arrivalPhotos: string[] }).arrivalPhotos || []);
          toast.success(`${uploadedUrls.length} photo${uploadedUrls.length > 1 ? 's' : ''} uploaded`);
        } else {
          const err = await response.json();
          toast.error('Failed to save photos', { description: (err as { message?: string }).message || 'Please try again' });
        }
      } catch (err) {
        console.error('Error saving arrival photos:', err);
        toast.error('Failed to save photos', { description: 'An error occurred. Please try again' });
      }
    }

    setUploading(false);
    const UPLOAD_PROGRESS_CLEAR_DELAY_MS = 2000;
    setTimeout(() => setUploadProgress([]), UPLOAD_PROGRESS_CLEAR_DELAY_MS);
  };

  const removeArrivalPhoto = async (index: number) => {
    const newPhotos = arrivalPhotos.filter((_, i) => i !== index);
    setArrivalPhotos(newPhotos);

    try {
      const response = await fetch(`/api/shipments/${params.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ arrivalPhotos: newPhotos }),
      });

      if (response.ok) {
        const data = await response.json();
        setShipment(data.shipment);
      } else {
        setArrivalPhotos(arrivalPhotos);
        const err = await response.json();
        toast.error('Failed to remove photo', { description: (err as { message?: string }).message || 'Please try again' });
      }
    } catch (err) {
      setArrivalPhotos(arrivalPhotos);
      console.error('Error removing photo:', err);
      toast.error('Failed to remove photo', { description: 'An error occurred. Please try again' });
    }
  };

  const canManageWorkflow = hasPermission(session?.user?.role, 'workflow:move') && hasPermission(session?.user?.role, 'shipments:manage');
  const canManageShipmentRecord = hasPermission(session?.user?.role, 'shipments:manage');
  // Adding shipment expenses posts to /api/ledger/expense, which allows finance:manage OR shipments:manage.
  const canAddLedgerExpense = hasAnyPermission(session?.user?.role, ['finance:manage', 'shipments:manage']);
  // Editing/deleting an expense row hits /api/ledger/[id], which requires finance:manage.
  const canManageShipmentExpenses = hasPermission(session?.user?.role, 'finance:manage');
  const canViewPurchasePrice = hasPermission(session?.user?.role, 'finance:manage');
  const canUploadArrivalPhotos = canManageWorkflow && 
    (shipment?.container?.status === 'ARRIVED_PORT' || 
     shipment?.container?.status === 'CUSTOMS_CLEARANCE' ||
     shipment?.container?.status === 'RELEASED');

  /** Delete handler passed to PhotoLightbox — removes the photo and closes the viewer */
  const handleLightboxDelete = useCallback(async (idx: number) => {
    await removeArrivalPhoto(idx);
    setLightbox(null);
  }, [arrivalPhotos]); // eslint-disable-line react-hooks/exhaustive-deps

  const statusStyles = useMemo(() => statusColors, []);
  const isAdmin = normalizeRole(session?.user?.role) === 'admin';
  const isInternal = isInternalUser(session?.user?.role);
  const canViewFinancialsTab =
    isInternal && hasAnyPermission(session?.user?.role, ['finance:view', 'finance:manage', 'shipments:manage']);
  const canViewBillingTab =
    isInternal &&
    hasAnyPermission(session?.user?.role, [
      'invoices:view',
      'invoices:manage',
      'finance:view',
      'finance:manage',
      'shipments:manage',
    ]);
  const canViewLedgerComparison = hasAnyPermission(session?.user?.role, ['finance:view', 'finance:manage', 'shipments:read_all']);
  const canManageCompanyLedger = hasPermission(session?.user?.role, 'finance:manage');
  const canViewWorkflowCompanyDetails = hasPermission(session?.user?.role, 'shipments:read_all');
  const isReleasedForTransit = shipment?.status === 'RELEASED' || shipment?.container?.status === 'RELEASED';
  const isShippingStage = shipment ? getShipmentWorkflowStage(shipment) === 'SHIPPING' : false;
  const canUseCompanyGetpass = isShippingStage || Boolean(shipment?.companyGetpassStartedAt || shipment?.companyGetpassCompletedAt);
  const canAssignDispatch = canManageWorkflow && !shipment?.dispatchId && !shipment?.containerId && !shipment?.transitId && shipment?.status === 'ON_HAND';
  const canAddShipmentExpense = Boolean(shipment?.containerId || shipment?.dispatchId || (shipment?.transitId && shipment?.transit?.currentCompany));
  const canAddDispatchExpense = Boolean(shipment?.dispatchId);
  const canAddTransitExpense = Boolean(shipment?.transitId && shipment?.transit?.currentCompany);
  const openShipmentTab = useCallback((target: number | string) => {
    let index: number;
    if (typeof target === 'string') {
      index = shipmentTabSlugs.indexOf(target);
      if (index === -1) index = 0;
    } else {
      index = target;
    }
    setActiveTab(index);
    const nextParams = new URLSearchParams(searchParams.toString());
    nextParams.set('tab', shipmentTabSlugs[index] || shipmentTabSlugs[0]);
    const nextUrl = `${window.location.pathname}?${nextParams.toString()}`;
    window.history.replaceState(window.history.state, '', nextUrl);
  }, [searchParams]);
  const expenseContextType = shipment?.containerId
    ? 'CONTAINER'
    : shipment?.transitId
    ? 'TRANSIT'
    : shipment?.dispatchId
    ? 'DISPATCH'
    : undefined;
  const expenseContextId = shipment?.containerId || shipment?.transitId || shipment?.dispatchId || undefined;
  const expenseLedgerHelpText = shipment?.container
    ? `Expenses from this page will recover against the container company ledger for ${shipment.container.containerNumber}.`
    : shipment?.transit?.currentCompany
    ? `Expenses from this page will recover against the current transit event company ledger for ${shipment.transit.referenceNumber}.`
    : shipment?.dispatch
    ? `Expenses from this page will recover against the dispatch company ledger for ${shipment.dispatch.referenceNumber}.`
    : 'Assign this shipment to a dispatch or container company, or add a transit event company, before posting expenses.';
  const expenseActionHelpText = [
    'Shipment Expense uses the shipment\'s primary accounting route.',
    canAddDispatchExpense ? `Dispatch Expense posts to dispatch ${shipment?.dispatch?.referenceNumber}.` : 'Dispatch Expense is available after dispatch assignment.',
    canAddTransitExpense ? `Transit Expense posts to the current transit event for ${shipment?.transit?.referenceNumber}.` : 'Transit Expense is available after transit assignment and event company setup.',
  ].join(' ');
  const classifiedShipmentExpenseData = useMemo(() => {
    const totals: Record<ClassifiedExpenseSource, number> = {
      SHIPMENT: 0,
      DISPATCH: 0,
      TRANSIT: 0,
    };
    const counts: Record<ClassifiedExpenseSource, number> = {
      SHIPMENT: 0,
      DISPATCH: 0,
      TRANSIT: 0,
    };
    const entries: Array<Shipment['ledgerEntries'][number] & { source: ClassifiedExpenseSource }> = [];

    for (const entry of shipment?.ledgerEntries || []) {
      if (entry.type !== 'DEBIT') continue;

      const metadata = (entry.metadata ?? {}) as Record<string, unknown>;
      const isExpense = metadata.isExpense === true || metadata.isExpense === 'true';
      const explicitSource = typeof metadata.expenseSource === 'string' ? metadata.expenseSource.toUpperCase() : undefined;
      const isContainerExpense = metadata.isContainerExpense === true || metadata.isContainerExpense === 'true';

      if (!isExpense && explicitSource !== 'SHIPMENT' && explicitSource !== 'DISPATCH' && explicitSource !== 'TRANSIT') {
        continue;
      }

      if (isContainerExpense) {
        continue;
      }

      const source = classifyExpenseSource(metadata);
      totals[source] += entry.amount;
      counts[source] += 1;
      entries.push({ ...entry, source });
    }

    return {
      entries,
      totals,
      counts,
      total: entries.reduce((sum, entry) => sum + entry.amount, 0),
    };
  }, [shipment?.ledgerEntries]);

  const filteredShipmentExpenseEntries = useMemo(() => {
    if (expenseSourceFilter === 'ALL') {
      return classifiedShipmentExpenseData.entries;
    }

    return classifiedShipmentExpenseData.entries.filter((entry) => entry.source === expenseSourceFilter);
  }, [classifiedShipmentExpenseData.entries, expenseSourceFilter]);

  const filteredShipmentExpenseTotal = useMemo(
    () => filteredShipmentExpenseEntries.reduce((sum, entry) => sum + entry.amount, 0),
    [filteredShipmentExpenseEntries]
  );

  // ⚡ Bolt: Consolidated multiple array iterations (.filter().reduce()) into single O(N) loops
  let userLedgerDebitsTotal = 0;
  let userLedgerCreditsTotal = 0;
  for (const entry of shipment?.ledgerEntries || []) {
    if (entry.type === 'DEBIT') userLedgerDebitsTotal += entry.amount;
    else if (entry.type === 'CREDIT') userLedgerCreditsTotal += entry.amount;
  }
  const netUserCharged = userLedgerDebitsTotal - userLedgerCreditsTotal;

  const companyLedgerEntries = useMemo(
    () => shipment?.companyLedgerEntries || [],
    [shipment?.companyLedgerEntries]
  );
  const companyLedgerCompanies = useMemo(() => {
    const candidates = [
      shipment?.shippingCompany ? { ...shipment.shippingCompany, source: 'Shipping' as const } : null,
      shipment?.dispatch?.company ? { ...shipment.dispatch.company, source: 'Dispatch' as const } : null,
      shipment?.transit?.currentCompany ? { ...shipment.transit.currentCompany, source: 'Transit' as const } : null,
    ].filter((company): company is { id: string; name: string; source: 'Shipping' | 'Dispatch' | 'Transit' } => Boolean(company));

    return Array.from(new Map(candidates.map((company) => [company.id, company])).values());
  }, [shipment?.dispatch?.company, shipment?.shippingCompany, shipment?.transit?.currentCompany]);
  let companyLedgerDebitsTotal = 0;
  let companyLedgerCreditsTotal = 0;
  for (const entry of companyLedgerEntries) {
    if (entry.type === 'DEBIT') companyLedgerDebitsTotal += entry.amount;
    else if (entry.type === 'CREDIT') companyLedgerCreditsTotal += entry.amount;
  }
  const netCompanyCharged = companyLedgerDebitsTotal - companyLedgerCreditsTotal;
  // Use normalized charged amounts for comparison so difference reflects what is displayed.
  const customerChargedForComparison = Math.abs(netUserCharged);
  const companyChargedForComparison = Math.abs(netCompanyCharged);
  const netDifference = customerChargedForComparison - companyChargedForComparison;

  const linkedCompanyLedgerEntriesByUserEntryId = useMemo(() => {
    const map = new Map<string, LinkedCompanyLedgerEntry>();

    for (const entry of companyLedgerEntries) {
      const metadata = (entry.metadata ?? {}) as Record<string, unknown>;
      const linkedUserExpenseEntryId = typeof metadata.linkedUserExpenseEntryId === 'string'
        ? metadata.linkedUserExpenseEntryId
        : typeof entry.reference === 'string' && entry.reference.startsWith('shipment-expense:')
        ? entry.reference.replace('shipment-expense:', '')
        : null;

      if (linkedUserExpenseEntryId) {
        map.set(linkedUserExpenseEntryId, entry);
      }
    }

    // Bidirectional link support: check customer entries that link to company entry id
    for (const entry of shipment?.ledgerEntries || []) {
      const metadata = (entry.metadata ?? {}) as Record<string, unknown>;
      const linkedCompanyId = typeof metadata.linkedCompanyLedgerEntryId === 'string'
        ? metadata.linkedCompanyLedgerEntryId
        : null;

      if (linkedCompanyId && !map.has(entry.id)) {
        const foundCompany = companyLedgerEntries.find((c) => c.id === linkedCompanyId);
        if (foundCompany) {
          map.set(entry.id, foundCompany);
        }
      }
    }

    return map;
  }, [companyLedgerEntries, shipment?.ledgerEntries]);

  const linkedCustomerEntriesByCompanyEntryId = useMemo(() => {
    const map = new Map<string, Shipment['ledgerEntries'][number]>();
    const userEntries = shipment?.ledgerEntries || [];

    for (const companyEntry of companyLedgerEntries) {
      const metadata = (companyEntry.metadata ?? {}) as Record<string, unknown>;
      const userEntryId = typeof metadata.linkedUserExpenseEntryId === 'string'
        ? metadata.linkedUserExpenseEntryId
        : typeof companyEntry.reference === 'string' && companyEntry.reference.startsWith('shipment-expense:')
        ? companyEntry.reference.replace('shipment-expense:', '')
        : null;

      if (userEntryId) {
        const found = userEntries.find((u) => u.id === userEntryId);
        if (found) {
          map.set(companyEntry.id, found);
        }
      }
    }

    for (const userEntry of userEntries) {
      const metadata = (userEntry.metadata ?? {}) as Record<string, unknown>;
      const companyId = typeof metadata.linkedCompanyLedgerEntryId === 'string'
        ? metadata.linkedCompanyLedgerEntryId
        : null;

      if (companyId && !map.has(companyId)) {
        map.set(companyId, userEntry);
      }
    }

    return map;
  }, [companyLedgerEntries, shipment?.ledgerEntries]);

  const expenseEntriesWithCompanyLedger = useMemo(
    () =>
      filteredShipmentExpenseEntries.map((entry) => ({
        ...entry,
        linkedCompanyLedgerEntry: linkedCompanyLedgerEntriesByUserEntryId.get(entry.id) || null,
      })),
    [filteredShipmentExpenseEntries, linkedCompanyLedgerEntriesByUserEntryId]
  );

  const comparisonTransactionsWithDrillDown = useMemo(
    () => {
      const companyEntries: ComparisonTransactionWithDrillDown[] = companyLedgerEntries.map((entry) => ({
        id: `company-${entry.id}`,
        source: 'COMPANY',
        companyLedgerEntry: entry,
        transactionDate: entry.transactionDate,
        description: entry.description,
        type: entry.type,
        amount: entry.amount,
        balance: entry.balance,
        notes: entry.notes,
        reference: entry.reference,
        metadata: entry.metadata,
        linkedCustomerEntry: linkedCustomerEntriesByCompanyEntryId.get(entry.id) || null,
      }));

      const customerEntries: ComparisonTransactionWithDrillDown[] = (shipment?.ledgerEntries || []).map((entry) => {
        const metadata = (entry.metadata ?? {}) as Record<string, unknown>;
        const ref = typeof metadata.reference === 'string'
          ? metadata.reference
          : typeof metadata.invoiceNumber === 'string'
          ? metadata.invoiceNumber
          : null;

        const invoiceNumber = typeof metadata.invoiceNumber === 'string'
          ? metadata.invoiceNumber
          : typeof ref === 'string' && ref.startsWith('INV-')
          ? ref
          : null;
        const invoiceId = typeof metadata.invoiceId === 'string' ? metadata.invoiceId : null;
        const invoiceStatus = typeof metadata.invoiceStatus === 'string'
          ? metadata.invoiceStatus
          : metadata.settled === true || metadata.isSettled === true
          ? 'PAID'
          : metadata.pendingInvoice === true
          ? 'PENDING'
          : invoiceNumber
          ? 'BILLED'
          : null;

        return {
          id: `customer-${entry.id}`,
          source: 'CUSTOMER',
          transactionDate: entry.transactionDate,
          description: entry.description,
          type: entry.type,
          amount: entry.amount,
          balance: entry.balance,
          notes: entry.notes,
          reference: ref,
          metadata: entry.metadata,
          invoiceId,
          invoiceNumber,
          invoiceStatus,
          userLedgerEntryId: entry.id,
          userLedgerEntry: entry,
          linkedCompanyLedgerEntry: linkedCompanyLedgerEntriesByUserEntryId.get(entry.id) || null,
        };
      });

      return [...companyEntries, ...customerEntries].sort(
        (left, right) => new Date(right.transactionDate).getTime() - new Date(left.transactionDate).getTime()
      );
    },
    [companyLedgerEntries, linkedCompanyLedgerEntriesByUserEntryId, linkedCustomerEntriesByCompanyEntryId, shipment?.ledgerEntries]
  );

  const purchasePriceRecord = useMemo(() => {
    const ledgerEntry = (shipment?.ledgerEntries || []).find((entry) => {
      const metadata = (entry.metadata ?? {}) as Record<string, unknown>;
      return metadata.isShipmentPurchasePrice === true;
    });

    if (ledgerEntry) {
      return {
        description: ledgerEntry.description,
        amount: ledgerEntry.amount,
        transactionDate: ledgerEntry.transactionDate,
      };
    }

    if (shipment?.serviceType === 'PURCHASE_AND_SHIPPING' && typeof shipment.purchasePrice === 'number' && shipment.purchasePrice > 0) {
      const vehicleLabel = [shipment.vehicleYear, shipment.vehicleMake, shipment.vehicleModel]
        .filter(Boolean)
        .join(' ')
        .trim();
      const vinSuffix = shipment.vehicleVIN ? ` (VIN: ${shipment.vehicleVIN})` : '';

      return {
        description: `Car purchase price for ${vehicleLabel || 'shipment'}${vinSuffix}`,
        amount: shipment.purchasePrice,
        transactionDate: shipment.updatedAt,
      };
    }

    return null;
  }, [shipment]);

  const openCompanyLedgerEntry = useCallback((entry: LinkedCompanyLedgerEntry) => {
    router.push(`/dashboard/finance/companies/${entry.companyId}?entryId=${entry.id}`);
  }, [router]);

  const totalEstimatedCost = (shipment?.price || 0) + (shipment?.insuranceValue || 0) + userLedgerDebitsTotal;

  if (loading) {
    return (
      <ProtectedRoute>
        <DetailPageSkeleton />
      </ProtectedRoute>
    );
  }

  if (error || !shipment) {
    return (
      <ProtectedRoute>
        <DashboardSurface>
          <DashboardPanel>
            <div className="flex flex-col items-center justify-center gap-4 py-12 text-center">
              <h2 className="text-xl font-semibold text-[var(--text-primary)]">Shipment Unavailable</h2>
              <p className="text-[var(--text-secondary)]">{error || 'We could not find this shipment.'}</p>
              <Button href="/dashboard/shipments">Back to Shipments</Button>
            </div>
          </DashboardPanel>
        </DashboardSurface>
      </ProtectedRoute>
    );
  }

  const statusStyle = statusStyles[shipment.status] || statusColors['ON_HAND'];
  const vehicleLabel = [shipment.vehicleYear, shipment.vehicleMake, shipment.vehicleModel].filter(Boolean).join(' ').trim() || 'Shipment Details';
  const shipmentRoute = shipment.container
    ? [shipment.container.loadingPort, shipment.container.destinationPort].filter(Boolean).join(' to ')
    : shipment.dispatch
    ? [shipment.dispatch.origin, shipment.dispatch.destination].filter(Boolean).join(' to ')
    : shipment.transit
    ? [shipment.transit.origin, shipment.transit.destination].filter(Boolean).join(' to ')
    : 'Route not assigned';
  const primaryPhoto = shipment.vehiclePhotos?.[0] || arrivalPhotos[0];
  const activeMovement = shipment.container?.containerNumber || shipment.dispatch?.referenceNumber || shipment.transit?.referenceNumber || 'Not assigned';
  const movementLabel = shipment.container
    ? 'Container'
    : shipment.dispatch
    ? 'Dispatch'
    : shipment.transit
    ? 'Transit'
    : 'Movement';
  const serviceLabel = shipment.serviceType === 'PURCHASE_AND_SHIPPING' ? 'Purchase + Shipping' : 'Shipping Only';
  const photoCount = (shipment.vehiclePhotos?.length || 0) + arrivalPhotos.length;
  const documentCount = shipment.documents?.length || 0;
  const damageCount = shipment.containerDamages?.length || 0;
  const priceListDispatchPosted = Boolean(shipment.priceListPricingSnapshot?.posted?.dispatch?.chargeId);
  const priceListShippingPosted = Boolean(shipment.priceListPricingSnapshot?.posted?.shipping?.chargeId);
  const priceListMatched = typeof shipment.priceListPricingSnapshot?.totalPrice === 'number' && shipment.priceListPricingSnapshot.totalPrice > 0;
  const priceListFullyPosted = priceListDispatchPosted && priceListShippingPosted;
  const priceListHeaderStatus = priceListFullyPosted ? 'Posted' : priceListMatched ? 'Matched' : 'Needs Setup';
  const priceListHeaderDetail = priceListFullyPosted
    ? 'Dispatch and shipping posted'
    : priceListMatched
    ? `${formatMoney(shipment.priceListPricingSnapshot?.totalPrice || 0)} matched`
    : 'No active match yet';
  const shipmentTabs: Array<{ index: number; label: string; count?: number; attention?: boolean }> = [
    { index: 0, label: 'Overview' },
    { index: 1, label: 'Live map' },
    { index: 2, label: 'Timeline' },
    { index: 3, label: 'Photos', count: photoCount },
    { index: 4, label: 'Documents', count: documentCount },
  ];
  if (canViewFinancialsTab) shipmentTabs.push({ index: 5, label: 'Financials' });
  if (canViewBillingTab) shipmentTabs.push({ index: 6, label: 'Billing' });
  if (isAdmin) shipmentTabs.push({ index: 7, label: 'Damages', count: damageCount, attention: damageCount > 0 });
  shipmentTabs.push({ index: 8, label: 'Details' });
  if (isAdmin) {
    shipmentTabs.push({ index: 9, label: 'Activity' });
    shipmentTabs.push({ index: 10, label: 'Customer' });
  }
  if (isAdmin && canUseCompanyGetpass) shipmentTabs.push({ index: 11, label: 'Company getpass' });
  if (isAdmin && canViewLedgerComparison) shipmentTabs.push({ index: 12, label: 'Company ledger' });

  return (
    <ProtectedRoute>
      {/* Mobile Detail View */}
      {shipment && (
        <div className="block sm:hidden">
          <DashboardSurface>
            <ShipmentMobileDetail
              shipment={shipment}
              onRefresh={refreshShipmentPage}
              canViewBilling={canViewBillingTab}
              purchasePriceRecord={purchasePriceRecord}
            />
          </DashboardSurface>
        </div>
      )}
      {/* Desktop Detail View */}
      <div className="hidden sm:block">
      <DashboardSurface>
        <div className="flex flex-col gap-4">
          <Breadcrumbs
            items={[
              { label: 'Shipments', href: '/dashboard/shipments' },
              { label: shipment.vehicleVIN || vehicleLabel, href: '' },
            ]}
          />

          <section className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--panel)]">
            <div className="flex flex-col gap-4 p-4 lg:flex-row lg:items-center">
              <button
                type="button"
                aria-label="Open vehicle photo"
                onClick={() => openLightbox(primaryPhoto ? [primaryPhoto] : [], 0, 'Vehicle Photo')}
                className="relative h-28 w-full shrink-0 overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--background)] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[rgba(var(--accent-gold-rgb),0.5)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--panel)] lg:h-24 lg:w-36"
              >
                {primaryPhoto && primaryPhoto !== failedPhotoUrl ? (
                  <Image src={primaryPhoto} alt={vehicleLabel} fill className="object-cover" sizes="144px" onError={() => setFailedPhotoUrl(primaryPhoto)} />
                ) : (
                  <div className="flex h-full items-center justify-center text-[var(--text-secondary)]">
                    <ImageIcon className="h-8 w-8" />
                  </div>
                )}
                <span className="absolute left-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-semibold text-white">
                  {serviceLabel}
                </span>
              </button>

              <div className="min-w-0 flex-1">
                <div className="mb-2 flex flex-wrap items-center gap-1.5">
                  <StatusBadge
                    status={shipment.status}
                    size="sm"
                    label={
                      shipment.transit?.currentEvent
                        ? `In Transit • ${shipment.transit.currentEvent.status}${
                            shipment.transit.currentEvent.location ? ` (${shipment.transit.currentEvent.location})` : ''
                          }`
                        : undefined
                    }
                  />
                  {shipment.paymentStatus && <StatusBadge status={shipment.paymentStatus} size="sm" />}
                  {shipment.releaseToken && <StatusBadge status="SUCCESS" size="sm" />}
                </div>
                <h1 className="text-xl font-semibold leading-tight text-[var(--text-primary)]">{vehicleLabel}</h1>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[var(--text-secondary)]">
                  <span className="inline-flex items-center gap-1">
                    VIN <strong className="font-mono text-[var(--text-primary)]">{shipment.vehicleVIN || 'N/A'}</strong>
                    {shipment.vehicleVIN && <CopyButton value={shipment.vehicleVIN} label="VIN" />}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    Lot <strong className="font-mono text-[var(--text-primary)]">{shipment.lotNumber || 'N/A'}</strong>
                    {shipment.lotNumber && <CopyButton value={shipment.lotNumber} label="Lot #" />}
                  </span>
                  {shipment.auctionName && <span>Auction <strong className="text-[var(--text-primary)]">{shipment.auctionName}</strong></span>}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button href="/dashboard/shipments" variant="outline" size="sm">
                  <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
                  Back
                </Button>
                {canManageShipmentRecord && (
                  <Button href={`/dashboard/shipments/${shipment.id}/edit`} size="sm">
                    <PenLine className="mr-1.5 h-3.5 w-3.5" />
                    Edit
                  </Button>
                )}
                <div className="relative">
                  <Button variant="outline" size="sm" icon={<MoreVertical className="h-4 w-4" />} onClick={(event) => setHeaderMenuAnchor(event.currentTarget)}>
                    More
                  </Button>
                  <RelativeMenu anchorEl={headerMenuAnchor} onClose={() => setHeaderMenuAnchor(null)}>
                    <RelativeMenuItem onClick={() => { setHeaderMenuAnchor(null); openShipmentTab('map'); }}>Live map</RelativeMenuItem>
                    <RelativeMenuItem onClick={() => {
                      setHeaderMenuAnchor(null);
                      openUniversalShipmentExport({
                        shipmentIds: [shipment.id],
                        title: `Export Shipment (${shipment.vehicleVIN || vehicleLabel})`,
                      });
                    }}>Export</RelativeMenuItem>
                    <RelativeMenuItem onClick={() => { setHeaderMenuAnchor(null); handleDownloadReceipt(); }}>Receipt</RelativeMenuItem>
                    {shipment.releaseToken && (
                      <RelativeMenuItem onClick={() => { setHeaderMenuAnchor(null); handleDownloadReleaseToken(); }}>Release token PDF</RelativeMenuItem>
                    )}
                    {canManageWorkflow && !shipment.releaseToken && (
                      <RelativeMenuItem onClick={() => { setHeaderMenuAnchor(null); void handleGenerateReleaseToken(); }} disabled={creatingReleaseToken || !isReleasedForTransit}>
                        Generate release token
                      </RelativeMenuItem>
                    )}
                    {canManageShipmentRecord && (
                      <RelativeMenuItem onClick={() => { setHeaderMenuAnchor(null); handleDelete(); }} danger>Delete shipment</RelativeMenuItem>
                    )}
                  </RelativeMenu>
                </div>
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-[var(--border)] px-4 py-3 sm:grid-cols-3 xl:grid-cols-5">
              <div className="min-w-0">
                <dt className="text-xs text-[var(--text-secondary)]">Customer</dt>
                <dd className="truncate text-sm font-semibold text-[var(--text-primary)]">{shipment.user.name || shipment.user.email}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs text-[var(--text-secondary)]">Route</dt>
                <dd className="truncate text-sm font-semibold text-[var(--text-primary)]">
                  {shipment.transit?.currentEvent
                    ? `${shipment.transit.currentEvent.origin} to ${shipment.transit.currentEvent.destination}`
                    : shipmentRoute}
                </dd>
                <dd className="truncate text-xs text-[var(--text-secondary)]">{movementLabel}: {activeMovement}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs text-[var(--text-secondary)]">ETA</dt>
                <dd className="text-sm font-semibold text-[var(--text-primary)]">{formatShortDate(shipment.container?.estimatedArrival)}</dd>
                <dd className="text-xs text-[var(--text-secondary)]">Created {formatShortDate(shipment.createdAt)}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs text-[var(--text-secondary)]">Balance</dt>
                <dd className="text-sm font-semibold tabular-nums text-[var(--text-primary)]">{formatMoney(netUserCharged)}</dd>
                <dd className="text-xs text-[var(--text-secondary)]">Expenses {formatMoney(classifiedShipmentExpenseData.total)}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs text-[var(--text-secondary)]">Price list</dt>
                <dd>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => openShipmentTab('financials')}
                    className="!h-auto !justify-start !p-0 !text-left !text-sm !font-semibold !text-[var(--text-primary)] hover:!text-[var(--accent-gold-text)]"
                  >
                    {priceListHeaderStatus}
                  </Button>
                </dd>
                <dd className="truncate text-xs text-[var(--text-secondary)]">{priceListHeaderDetail}</dd>
              </div>
            </dl>
          </section>
        </div>

        <ShipmentMilestoneStepper
          shipment={shipment}
          onOpenTab={openShipmentTab}
        />

        <ShipmentNextActionPanel
          shipment={shipment}
          canAssignDispatch={canAssignDispatch}
          canManageWorkflow={canManageWorkflow}
          isReleasedForTransit={isReleasedForTransit}
          creatingReleaseToken={creatingReleaseToken}
          onAssignDispatch={() => setOpenAssignDispatch(true)}
          onAssignTransit={openAssignTransitDialog}
          onGenerateReleaseToken={handleGenerateReleaseToken}
          onOpenFinancials={() => openShipmentTab('financials')}
          onOpenBilling={() => openShipmentTab('billing')}
          onOpenDetails={() => openShipmentTab('details')}
        />

        <section className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--panel)]">
          <div
            role="tablist"
            aria-label="Shipment sections"
            className="flex flex-nowrap items-stretch overflow-x-auto border-b border-[var(--border)] px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            onKeyDown={(event) => {
              const isArrow = event.key === 'ArrowRight' || event.key === 'ArrowLeft';
              const isEdge = event.key === 'Home' || event.key === 'End';
              if (!isArrow && !isEdge) return;
              const current = shipmentTabs.findIndex((tab) => tab.index === activeTab);
              if (current < 0) return;
              event.preventDefault();
              const nextIndex = event.key === 'Home'
                ? 0
                : event.key === 'End'
                  ? shipmentTabs.length - 1
                  : (current + (event.key === 'ArrowRight' ? 1 : -1) + shipmentTabs.length) % shipmentTabs.length;
              const next = shipmentTabs[nextIndex];
              openShipmentTab(next.index);
              document.getElementById(`shipment-tab-${next.index}`)?.focus();
            }}
          >
            {shipmentTabs.map((tab) => {
              const selected = activeTab === tab.index;
              return (
                <Button
                  key={tab.index}
                  id={`shipment-tab-${tab.index}`}
                  type="button"
                  variant="ghost"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`shipment-tabpanel-${tab.index}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => openShipmentTab(tab.index)}
                  className={`!-mb-px !h-auto min-h-12 !shrink-0 !whitespace-nowrap !rounded-none !border-b-2 !px-3 !text-sm !font-medium sm:!px-3.5 ${selected ? '!border-[var(--accent-gold)] !text-[var(--accent-gold-text)]' : '!border-transparent !text-[var(--text-secondary)] hover:!bg-[rgba(var(--accent-gold-rgb),0.08)] hover:!text-[var(--text-primary)]'}`}
                >
                  {tab.label}
                  {tab.count ? (
                    <span className={`ml-1.5 tabular-nums text-xs ${tab.attention ? 'text-[var(--error)]' : 'text-[var(--text-secondary)]'}`}>{tab.count}<span className="sr-only"> items</span></span>
                  ) : null}
                </Button>
              );
            })}
          </div>
          <div className="min-w-0 p-4">
        <TabPanel value={activeTab} index={0}>
          <ShipmentOverviewTab
            shipment={shipment}
            statusStyle={statusStyle}
            containerStatusColors={containerStatusColors}
            isAdmin={isAdmin}
            canViewWorkflowCompanyDetails={canViewWorkflowCompanyDetails}
            canAssignDispatch={canAssignDispatch}
            canManageWorkflow={canManageWorkflow}
            canManageShipmentRecord={canManageShipmentRecord}
            canViewPurchasePrice={canViewPurchasePrice}
            isReleasedForTransit={isReleasedForTransit}
            creatingReleaseToken={creatingReleaseToken}
            formatStatus={formatStatus}
            onOpenAssignDispatch={() => setOpenAssignDispatch(true)}
            onOpenAssignTransit={openAssignTransitDialog}
            onGenerateReleaseToken={() => {
              void handleGenerateReleaseToken();
            }}
            onRemoveFromDispatch={() => {
              void handleRemoveFromDispatch();
            }}
            onRemoveFromTransit={() => {
              void handleRemoveFromTransit();
            }}
          />
        </TabPanel>

        {/* Live Map Tab */}
        <TabPanel value={activeTab} index={1}>
          <ShipmentLiveMapPanel shipment={shipment} isExpandedView />
        </TabPanel>

        {/* Timeline Tab */}
        <TabPanel value={activeTab} index={2}>
          <ShipmentTimelineTab
            items={shipment.unifiedTimeline || []}
            onOpenCompanyLedgerEntry={(companyId, entryId) => {
              router.push(`/dashboard/finance/companies/${companyId}?entryId=${entryId}`);
            }}
          />
        </TabPanel>

        {/* Photos Tab */}
        <TabPanel value={activeTab} index={3}>
          <ShipmentPhotosTab
            vehicleLabel={vehicleLabel}
            vehiclePhotos={shipment.vehiclePhotos || []}
            arrivalPhotos={arrivalPhotos}
            canUploadArrivalPhotos={canUploadArrivalPhotos}
            uploading={uploading}
            uploadProgress={uploadProgress}
            onVehiclePhotoClick={(idx) => openLightbox(shipment.vehiclePhotos || [], idx, 'Vehicle Photos')}
            onArrivalPhotoClick={(idx) => openLightbox(arrivalPhotos, idx, 'Arrival Photos')}
            onDownloadSingle={downloadPhoto}
            onDownloadAll={downloadAllPhotos}
            onUploadArrivalPhotos={handleArrivalPhotosUpload}
            onRemoveArrivalPhoto={removeArrivalPhoto}
            onOpenAiDamageScan={() => openShipmentTab(7)}
          />
        </TabPanel>

        {/* Documents Tab */}
        <TabPanel value={activeTab} index={4}>
          <ShipmentDocumentsTab
            documents={shipment.documents || []}
            shipmentId={shipment.id}
            readOnly={!hasPermission(session?.user?.role, 'documents:manage')}
            onDocumentsChange={() => {
              void refreshShipmentPage();
            }}
          />
        </TabPanel>

        {/* Financials Tab (Internal finance/operations roles) */}
        {canViewFinancialsTab && (
        <TabPanel value={activeTab} index={5}>
          <ShipmentFinancialsTab
            shipment={shipment}
            canManageShipmentExpenses={canManageShipmentExpenses}
            canAddLedgerExpense={canAddLedgerExpense}
            canAddShipmentExpense={canAddShipmentExpense}
            canAddDispatchExpense={canAddDispatchExpense}
            canAddTransitExpense={canAddTransitExpense}
            canViewLedgerComparison={canViewLedgerComparison}
            expenseActionHelpText={expenseActionHelpText}
            expenseLedgerHelpText={expenseLedgerHelpText}
            companyChargedForComparison={companyChargedForComparison}
            companyLedgerDebitsTotal={companyLedgerDebitsTotal}
            companyLedgerCreditsTotal={companyLedgerCreditsTotal}
            customerChargedForComparison={customerChargedForComparison}
            userLedgerDebitsTotal={userLedgerDebitsTotal}
            userLedgerCreditsTotal={userLedgerCreditsTotal}
            netDifference={netDifference}
            comparisonTransactions={comparisonTransactionsWithDrillDown}
            classifiedShipmentExpenseData={classifiedShipmentExpenseData}
            filteredShipmentExpenseTotal={filteredShipmentExpenseTotal}
            expenseSourceFilter={expenseSourceFilter}
            expenseEntriesWithCompanyLedger={expenseEntriesWithCompanyLedger}
            deletingExpenseId={deletingExpenseId}
            totalEstimatedCost={totalEstimatedCost}
            expenseSourceLabels={expenseSourceLabels}
            expenseSourceDescriptions={expenseSourceDescriptions}
            expenseSourceStyles={expenseSourceStyles}
            onOpenShipmentExpense={() => setExpenseAction({
              modalTitle: 'Add Shipment Expense',
              contextType: expenseContextType,
              contextId: expenseContextId,
            })}
            onOpenDispatchExpense={() => setExpenseAction({
              modalTitle: 'Add Dispatch Expense',
              contextType: 'DISPATCH',
              contextId: shipment?.dispatchId || undefined,
            })}
            onOpenTransitExpense={() => setExpenseAction({
              modalTitle: 'Add Transit Expense',
              contextType: 'TRANSIT',
              contextId: shipment?.transitId || undefined,
            })}
            onExpenseSourceFilterChange={setExpenseSourceFilter}
            onOpenCompanyLedgerEntry={openCompanyLedgerEntry}
            onDeleteExpense={(entryId) => {
              void handleDeleteExpense(entryId);
            }}
            onDeleteComparisonTransaction={handleDeleteComparisonTransaction}
            onUpdateComparisonTransaction={handleUpdateComparisonTransaction}
            onLinkTransactions={handleLinkTransactions}
            onUnlinkTransactions={handleUnlinkTransactions}
            onBatchDeleteTransactions={handleBatchDeleteTransactions}
            onExpenseUpdated={() => {
              void refreshShipmentPage();
            }}
          />
        </TabPanel>
        )}

        {/* Billing Tab (Internal billing/finance/operations roles) */}
        {canViewBillingTab && (
        <TabPanel value={activeTab} index={6}>
          <ShipmentBillingTab
            shipmentId={shipment.id}
            refreshKey={`${shipment.updatedAt}-${shipment.ledgerEntries.length}-${shipment.containerDamages.length}`}
            purchasePriceRecord={purchasePriceRecord}
            onBillingChanged={() => {
              void refreshShipmentPage();
            }}
          />
        </TabPanel>
        )}

        {/* Damages Tab (Admin only) */}
        {isAdmin && (
        <TabPanel value={activeTab} index={7}>
          <ShipmentDamagesTab damages={shipment.containerDamages || []} shipment={shipment} />
        </TabPanel>
        )}

        {/* Details Tab */}
        <TabPanel value={activeTab} index={8}>
          <ShipmentDetailsTab shipment={shipment} formatStatus={formatStatus} />
        </TabPanel>

        {isAdmin && (
          <TabPanel value={activeTab} index={9}>
            <ShipmentActivityTab logs={shipment.auditLogs || []} />
          </TabPanel>
        )}

        {/* Customer Tab (Admin Only) */}
        {isAdmin && (
          <TabPanel value={activeTab} index={10}>
            <ShipmentCustomerTab user={shipment.user} shipmentId={shipment.id} />
          </TabPanel>
        )}

        {isAdmin && canUseCompanyGetpass && (
          <TabPanel value={activeTab} index={11}>
            <ShipmentCompanyGetpassTab
              shipmentId={shipment.id}
              company={shipment.shippingCompany}
              startedAt={shipment.companyGetpassStartedAt}
              completedAt={shipment.companyGetpassCompletedAt}
              durationSeconds={shipment.companyGetpassDurationSeconds}
              canStart={canManageWorkflow}
              onStarted={(companyGetpassStartedAt) => {
                setShipment((currentShipment) =>
                  currentShipment ? { ...currentShipment, companyGetpassStartedAt } : currentShipment
                );
              }}
              onCompleted={(companyGetpassCompletedAt, companyGetpassDurationSeconds) => {
                setShipment((currentShipment) =>
                  currentShipment
                    ? { ...currentShipment, companyGetpassCompletedAt, companyGetpassDurationSeconds }
                    : currentShipment
                );
              }}
              onUndone={() => {
                setShipment((currentShipment) =>
                  currentShipment ? { ...currentShipment, companyGetpassStartedAt: null } : currentShipment
                );
              }}
            />
          </TabPanel>
        )}

        {isAdmin && canViewLedgerComparison && (
          <TabPanel value={activeTab} index={12}>
            <ShipmentCompanyLedgerTab
              shipmentId={shipment.id}
              companies={companyLedgerCompanies}
              entries={companyLedgerEntries}
              paymentSummary={shipment.companyPaymentSummary || { charged: 0, paid: 0, remaining: 0, status: 'NOT_DUE' }}
              canManageLedger={canManageCompanyLedger}
              shipment={shipment}
              onTransactionCreated={() => {
                void refreshShipmentPage();
              }}
            />
          </TabPanel>
        )}
          </div>
        </section>

        {/* Mobile Floating Sticky Action Bar */}
        <div
          className="block sm:hidden fixed bottom-[calc(68px+env(safe-area-inset-bottom,0px))] left-3 right-3 z-40 p-2 rounded-2xl border border-[rgba(var(--accent-gold-rgb),0.3)] bg-[rgba(var(--panel-rgb),0.92)] backdrop-blur-xl shadow-lg"
          style={{ boxShadow: '0 8px 32px rgba(var(--shadow-rgb), 0.2)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => openShipmentTab('map')}
              className="flex-1 text-xs border-cyan-500/40 text-cyan-500"
            >
              <Radio className="mr-1 h-3.5 w-3.5 animate-pulse" />
              Live Map
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleDownloadReceipt}
              className="flex-1 text-xs"
            >
              <FileText className="mr-1 h-3.5 w-3.5" />
              Receipt
            </Button>
            {canManageShipmentRecord && (
              <Button
                href={`/dashboard/shipments/${shipment.id}/edit`}
                variant="primary"
                size="sm"
                className="flex-1 text-xs"
              >
                <PenLine className="mr-1 h-3.5 w-3.5" />
                Edit
              </Button>
            )}
          </div>
        </div>
      </DashboardSurface>

      <ShipmentDetailOverlays
        lightbox={lightbox}
        canDeleteArrivalLightbox={Boolean(canUploadArrivalPhotos && lightbox?.title === 'Arrival Photos')}
        downloading={downloading}
        onCloseLightbox={() => setLightbox(null)}
        onNavigateLightbox={(idx) => setLightbox((prev) => (prev ? { ...prev, index: idx } : prev))}
        onDeleteFromLightbox={canUploadArrivalPhotos ? handleLightboxDelete : undefined}
        onDownloadPhoto={downloadPhoto}
        onDownloadAllPhotos={downloadAllPhotos}
        canManageWorkflow={canManageWorkflow}
        openAssignDispatch={openAssignDispatch}
        onCloseAssignDispatch={() => setOpenAssignDispatch(false)}
        loadingDispatches={loadingDispatches}
        assigningDispatch={assigningDispatch}
        availableDispatches={availableDispatches}
        dispatchIdToAssign={dispatchIdToAssign}
        onDispatchIdChange={setDispatchIdToAssign}
        onAssignDispatch={handleAssignDispatch}
        openAssignTransit={openAssignTransit}
        onCloseAssignTransit={() => setOpenAssignTransit(false)}
        loadingTransits={loadingTransits}
        assigningTransit={assigningTransit}
        availableTransits={availableTransits}
        transitIdToAssign={transitIdToAssign}
        onTransitIdChange={setTransitIdToAssign}
        releaseTokenToAssign={releaseTokenToAssign}
        onReleaseTokenChange={setReleaseTokenToAssign}
        showReleaseToken={showReleaseToken}
        onToggleReleaseToken={() => setShowReleaseToken((prev) => !prev)}
        onAssignTransit={handleAssignTransit}
        shipmentId={shipment?.id || null}
        expenseAction={expenseAction}
        onCloseExpenseAction={() => setExpenseAction(null)}
        onExpenseSuccess={() => {
          void refreshShipmentPage();
        }}
      />
      </div>
    </ProtectedRoute>
  );
}

// useSearchParams() must sit under a Suspense boundary or static
// prerendering fails (missing-suspense-with-csr-bailout).
export default function ShipmentDetailPage() {
  return (
    <Suspense fallback={<div aria-busy="true" style={{ minHeight: '50vh' }} />}>
      <ShipmentDetailPageContent />
    </Suspense>
  );
}
