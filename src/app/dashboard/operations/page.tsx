'use client';

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import {
  Truck,
  Package,
  Ship,
  Layers,
  Search,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  MapPin,
  Calendar,
  Eye,
  Trash2,
  X,
  GripVertical,
  CheckSquare,
  Square,
  ArrowUpRight,
  Filter,
  Sparkles,
  Info,
  Clock,
  Compass,
  ArrowLeftRight,
  Key,
  FileCheck,
  FileX,
  Printer,
  Share2,
  Send,
  Zap,
  DollarSign,
  Maximize2,
  Car,
  Camera,
  Network,
} from 'lucide-react';
import ProtectedRoute from '@/components/auth/ProtectedRoute';
import { DashboardSurface, DashboardPanel, DashboardGrid } from '@/components/dashboard/DashboardSurface';
import { PageHeader, Button, IconButton, toast, CopyButton, Modal, FormField, Select, BareSelect, CompactSkeleton } from '@/components/design-system';
import { DataTable } from '@/components/ui/DataTable';
import { DISPATCH_STATUS_LABELS } from '@/lib/dispatch-workflow';
import VehicleDamageInspectionModal from '@/components/inspections/VehicleDamageInspectionModal';
import { BarcodeScannerModal } from '@/components/ui/BarcodeScannerModal';
import OperationsFlowCanvas from '@/components/operations/OperationsFlowCanvas';

interface ShipmentItem {
  id: string;
  vehicleYear: number | null;
  vehicleMake: string | null;
  vehicleModel: string | null;
  vehicleVIN: string | null;
  lotNumber: string | null;
  status: string;
  destinationPort?: string | null;
  auctionName?: string | null;
  purchaseLocation?: string | null;
  purchasePrice?: number | null;
  hasKey?: boolean | null;
  hasTitle?: boolean | null;
  titleStatus?: string | null;
  createdAt?: string;
  user?: { id: string; name: string | null; email: string; phone?: string | null };
  dispatch?: { id: string; referenceNumber: string; status: string } | null;
  container?: { id: string; containerNumber: string; status: string; destinationPort?: string | null } | null;
  dispatchId?: string | null;
  containerId?: string | null;
}

interface DispatchItem {
  id: string;
  referenceNumber: string;
  origin: string;
  destination: string;
  status: string;
  estimatedArrival: string | null;
  notes?: string | null;
  company: { id: string; name: string; code: string | null };
  shipments: {
    id: string;
    vehicleYear: number | null;
    vehicleMake: string | null;
    vehicleModel: string | null;
    vehicleVIN: string | null;
    status: string;
    lotNumber?: string | null;
    hasKey?: boolean | null;
    hasTitle?: boolean | null;
  }[];
  _count: { shipments: number; events: number; expenses: number };
}

interface ContainerItem {
  id: string;
  containerNumber: string;
  status: string;
  vesselName: string | null;
  voyageNumber?: string | null;
  shippingLine?: string | null;
  loadingPort?: string | null;
  destinationPort: string | null;
  maxCapacity: number;
  currentCount: number;
  departureDate?: string | null;
  estimatedArrival?: string | null;
  company?: { id: string; name: string; code: string | null } | null;
  shipments: {
    id: string;
    vehicleYear: number | null;
    vehicleMake: string | null;
    vehicleModel: string | null;
    vehicleVIN: string | null;
    status: string;
    lotNumber?: string | null;
    hasKey?: boolean | null;
    hasTitle?: boolean | null;
    destinationPort?: string | null;
  }[];
}

interface CompanyItem {
  id: string;
  name: string;
  code: string | null;
  type?: string | null;
}

type BoardMode = 'flow' | 'dispatch' | 'container' | 'pipeline' | 'analytics';
type FilterTag = 'all' | 'title_ok' | 'title_pending' | 'has_keys' | 'aging_alert';

const FILTER_LABELS: Record<FilterTag, string> = {
  all: 'All ready',
  title_ok: 'Title ready',
  title_pending: 'Title pending',
  has_keys: 'Keys present',
  aging_alert: 'Yard aging > 14 days',
};

const PIPELINE_COLUMNS = [
  { key: 'ON_HAND', label: 'Yard / Warehouse', color: '#F59E0B', desc: 'Vehicles received and ready for dispatch' },
  { key: 'DISPATCHING', label: 'Inland Dispatch', color: '#3B82F6', desc: 'Assigned to carrier or in transit to port' },
  { key: 'IN_TRANSIT', label: 'Ocean Container', color: '#6366F1', desc: 'Loaded into vessel container' },
  { key: 'ARRIVED_PORT', label: 'Port & Customs', color: '#10B981', desc: 'Discharged at destination port' },
  { key: 'DELIVERED', label: 'Delivered / Handover', color: '#14B8A6', desc: 'Final release and gatepass issued' },
];

export default function OperationsBoardPage() {
  const router = useRouter();
  const { data: session } = useSession();

  const [mode, setMode] = useState<BoardMode>('dispatch');
  const [shipments, setShipments] = useState<ShipmentItem[]>([]);
  const [dispatches, setDispatches] = useState<DispatchItem[]>([]);
  const [containers, setContainers] = useState<ContainerItem[]>([]);
  const [companies, setCompanies] = useState<CompanyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(intervalId);
  }, []);

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [activeFilterTag, setActiveFilterTag] = useState<FilterTag>('all');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [boardToolsOpen, setBoardToolsOpen] = useState(false);
  const [portFilter, setPortFilter] = useState<string>('all');
  const [selectedShipmentIds, setSelectedShipmentIds] = useState<string[]>([]);
  
  // Dragging State
  const [draggedShipmentIds, setDraggedShipmentIds] = useState<string[]>([]);
  const [activeDropTarget, setActiveDropTarget] = useState<string | null>(null);

  // Quick Action Modals
  const [showCreateDispatchModal, setShowCreateDispatchModal] = useState(false);
  const [creatingDispatch, setCreatingDispatch] = useState(false);
  const [dispatchForm, setDispatchForm] = useState({
    companyId: '',
    origin: 'USA East Coast Yard',
    destination: 'Port of Newark (USNWK)',
    estimatedArrival: '',
    notes: '',
  });

  const [showCreateContainerModal, setShowCreateContainerModal] = useState(false);
  const [creatingContainer, setCreatingContainer] = useState(false);
  const [containerForm, setContainerForm] = useState({
    containerNumber: '',
    destinationPort: 'Port of Jebel Ali (AEJEA)',
    maxCapacity: 4,
    companyId: '',
    notes: '',
  });

  // Quick Assign Modal State (for click / touch-friendly workflow)
  const [assignTargetType, setAssignTargetType] = useState<'dispatch' | 'container' | null>(null);
  const [singleAssignShipment, setSingleAssignShipment] = useState<ShipmentItem | null>(null);
  const [inspectingShipment, setInspectingShipment] = useState<ShipmentItem | null>(null);

  // Printable Load Sheet Modal
  const [printManifestData, setPrintManifestData] = useState<{
    type: 'dispatch' | 'container';
    referenceNumber: string;
    carrierName: string;
    origin: string;
    destination: string;
    eta?: string | null;
    shipments: ShipmentItem[];
  } | null>(null);

  const fetchBoardData = useCallback(async () => {
    try {
      const res = await fetch('/api/operations');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load operations data');

      setShipments(data.shipments || []);
      setDispatches(data.dispatches || []);
      setContainers(data.containers || []);
      setCompanies(data.companies || []);
      if (data.companies?.length > 0 && !dispatchForm.companyId) {
        setDispatchForm((prev) => ({ ...prev, companyId: data.companies[0].id }));
      }
    } catch (err) {
      console.error(err);
      toast.error('Failed to load board data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [dispatchForm.companyId]);

  useEffect(() => {
    (async () => {
      await fetchBoardData();
    })();
  }, [fetchBoardData]);

  const handleRefreshBoard = async () => {
    setRefreshing(true);
    try {
      await fetchBoardData();
    } finally {
      setRefreshing(false);
    }
  };

  // Unique Destination Ports list for filtering
  const availablePorts = useMemo(() => {
    const ports = new Set<string>();
    shipments.forEach((s) => {
      if (s.destinationPort) ports.add(s.destinationPort);
    });
    containers.forEach((c) => {
      if (c.destinationPort) ports.add(c.destinationPort);
    });
    return Array.from(ports);
  }, [shipments, containers]);

  // Yard aging dwell time helper
  const getDwellDays = useCallback((createdAt?: string) => {
    if (!createdAt) return 0;
    const diffMs = now - new Date(createdAt).getTime();
    return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
  }, [now]);

  // Filtered pool of ready shipments
  const readyShipmentsPool = useMemo(() => {
    return shipments.filter((s) => {
      // Mode suitability
      let matchesMode = true;
      if (mode === 'dispatch') {
        matchesMode = !s.dispatchId;
      } else if (mode === 'container') {
        matchesMode = !s.containerId;
      }

      if (!matchesMode) return false;

      // Port filter
      if (portFilter !== 'all' && s.destinationPort !== portFilter) {
        return false;
      }

      // Operational Filter Tag
      if (activeFilterTag === 'title_ok' && !s.hasTitle) return false;
      if (activeFilterTag === 'title_pending' && s.hasTitle) return false;
      if (activeFilterTag === 'has_keys' && !s.hasKey) return false;
      if (activeFilterTag === 'aging_alert' && getDwellDays(s.createdAt) < 14) return false;

      // Text Search
      if (searchQuery) {
        const text = `${s.vehicleYear || ''} ${s.vehicleMake || ''} ${s.vehicleModel || ''} ${s.vehicleVIN || ''} ${s.lotNumber || ''} ${s.user?.name || ''} ${s.destinationPort || ''} ${s.auctionName || ''}`.toLowerCase();
        if (!text.includes(searchQuery.toLowerCase())) return false;
      }

      return true;
    });
  }, [shipments, mode, portFilter, activeFilterTag, searchQuery, getDwellDays]);

  // Drag & Drop Handlers
  const handleDragStart = (e: React.DragEvent, shipmentId: string) => {
    let idsToDrag = [shipmentId];
    if (selectedShipmentIds.includes(shipmentId) && selectedShipmentIds.length > 1) {
      idsToDrag = selectedShipmentIds;
    } else {
      setSelectedShipmentIds([shipmentId]);
    }

    setDraggedShipmentIds(idsToDrag);
    e.dataTransfer.setData('text/plain', JSON.stringify(idsToDrag));
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (activeDropTarget !== targetId) {
      setActiveDropTarget(targetId);
    }
  };

  const handleDragLeave = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    if (activeDropTarget === targetId) {
      setActiveDropTarget(null);
    }
  };

  // Drop into a Dispatch Lane
  const handleDropToDispatch = async (dispatchId: string) => {
    setActiveDropTarget(null);
    const ids = draggedShipmentIds.length > 0 ? draggedShipmentIds : selectedShipmentIds;
    if (!ids || ids.length === 0) return;

    const targetDispatch = dispatches.find((d) => d.id === dispatchId);
    const count = ids.length;

    // Optimistic UI Update
    setShipments((prev) =>
      prev.map((s) => (ids.includes(s.id) ? { ...s, dispatchId, status: 'DISPATCHING' } : s))
    );

    try {
      const res = await fetch('/api/operations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'assign_to_dispatch',
          targetId: dispatchId,
          shipmentIds: ids,
        }),
      });

      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'Failed to assign to dispatch');

      toast.success(`Assigned ${count} vehicle(s) to ${targetDispatch?.referenceNumber || 'Dispatch'}`);
      setSelectedShipmentIds([]);
      setDraggedShipmentIds([]);
      fetchBoardData();
    } catch (err) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : 'Failed to assign shipment to dispatch');
      fetchBoardData();
    }
  };

  // Drop into a Container
  const handleDropToContainer = async (containerId: string) => {
    setActiveDropTarget(null);
    const ids = draggedShipmentIds.length > 0 ? draggedShipmentIds : selectedShipmentIds;
    if (!ids || ids.length === 0) return;

    const targetContainer = containers.find((c) => c.id === containerId);
    const count = ids.length;

    if (targetContainer && targetContainer.shipments.length + count > targetContainer.maxCapacity) {
      toast.error(`Exceeds capacity: ${targetContainer.shipments.length + count}/${targetContainer.maxCapacity}`);
      return;
    }

    try {
      const res = await fetch('/api/operations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'assign_to_container',
          targetId: containerId,
          shipmentIds: ids,
        }),
      });

      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'Failed to assign to container');

      toast.success(`Stowed ${count} vehicle(s) into container ${targetContainer?.containerNumber || ''}`);
      setSelectedShipmentIds([]);
      setDraggedShipmentIds([]);
      fetchBoardData();
    } catch (err) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : 'Failed to assign shipment to container');
      fetchBoardData();
    }
  };

  // Drop into Pipeline Stage
  const handleDropToPipelineStage = async (newStatus: string) => {
    setActiveDropTarget(null);
    const ids = draggedShipmentIds.length > 0 ? draggedShipmentIds : selectedShipmentIds;
    if (!ids || ids.length === 0) return;

    const count = ids.length;

    try {
      const res = await fetch('/api/operations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'move_shipment_status',
          status: newStatus,
          shipmentIds: ids,
        }),
      });

      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'Failed to update shipment status');

      toast.success(`Moved ${count} vehicle(s) to ${newStatus.replace('_', ' ')}`);
      setSelectedShipmentIds([]);
      setDraggedShipmentIds([]);
      fetchBoardData();
    } catch (err) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : 'Failed to update status');
      fetchBoardData();
    }
  };

  // Unassign actions
  const handleUnassignFromDispatch = async (shipmentId: string) => {
    try {
      const res = await fetch('/api/operations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'unassign_from_dispatch', shipmentIds: [shipmentId] }),
      });
      if (!res.ok) throw new Error('Failed to unassign');
      toast.info('Vehicle returned to ready pool');
      fetchBoardData();
    } catch {
      toast.error('Failed to unassign vehicle');
    }
  };

  const handleUnassignFromContainer = async (shipmentId: string) => {
    try {
      const res = await fetch('/api/operations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'unassign_from_container', shipmentIds: [shipmentId] }),
      });
      if (!res.ok) throw new Error('Failed to unassign');
      toast.info('Vehicle removed from container');
      fetchBoardData();
    } catch {
      toast.error('Failed to unassign vehicle');
    }
  };

  // 1-Click Smart Auto-Stow by Destination Port
  const handleAutoStowByPort = async () => {
    try {
      setRefreshing(true);
      const res = await fetch('/api/operations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'auto_stow_by_port' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Auto-stow failed');

      if (data.count === 0) {
        toast.info('No matching open containers or vehicles for auto-stow');
      } else {
        toast.success(`Smart Auto-Stow: Stowed ${data.count} vehicle(s) by destination port`);
      }
      fetchBoardData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Auto-stow failed');
    } finally {
      setRefreshing(false);
    }
  };

  // Update Dispatch status
  const handleUpdateDispatchStatus = async (dispatchId: string, nextStatus: string) => {
    try {
      const res = await fetch('/api/operations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_dispatch_status',
          targetId: dispatchId,
          status: nextStatus,
        }),
      });
      if (!res.ok) throw new Error('Failed to update dispatch status');
      toast.success(`Dispatch marked as ${nextStatus}`);
      fetchBoardData();
    } catch {
      toast.error('Failed to update dispatch status');
    }
  };

  // Create Dispatch
  const handleCreateDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dispatchForm.companyId) {
      toast.error('Please select a carrier');
      return;
    }

    try {
      setCreatingDispatch(true);
      const res = await fetch('/api/operations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_dispatch',
          data: dispatchForm,
        }),
      });

      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'Failed to create dispatch');

      toast.success(`Created dispatch ${result.dispatch?.referenceNumber || ''}`);
      setShowCreateDispatchModal(false);
      fetchBoardData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create dispatch');
    } finally {
      setCreatingDispatch(false);
    }
  };

  // Create Container
  const handleCreateContainer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!containerForm.containerNumber) {
      toast.error('Container number is required');
      return;
    }

    try {
      setCreatingContainer(true);
      const res = await fetch('/api/operations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_container',
          data: containerForm,
        }),
      });

      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'Failed to create container');

      toast.success(`Created container ${result.container?.containerNumber || ''}`);
      setShowCreateContainerModal(false);
      setContainerForm({
        containerNumber: '',
        destinationPort: 'Port of Jebel Ali (AEJEA)',
        maxCapacity: 4,
        companyId: '',
        notes: '',
      });
      fetchBoardData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create container');
    } finally {
      setCreatingContainer(false);
    }
  };

  // Selection toggle
  const toggleSelectShipment = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedShipmentIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectAllPool = () => {
    if (selectedShipmentIds.length === readyShipmentsPool.length) {
      setSelectedShipmentIds([]);
    } else {
      setSelectedShipmentIds(readyShipmentsPool.map((s) => s.id));
    }
  };

  // Quick Open Print Manifest
  const openDispatchManifest = (dispatch: DispatchItem) => {
    const fullShipments = shipments.filter((s) => s.dispatchId === dispatch.id);
    setPrintManifestData({
      type: 'dispatch',
      referenceNumber: dispatch.referenceNumber,
      carrierName: dispatch.company?.name || 'Inland Towing Carrier',
      origin: dispatch.origin,
      destination: dispatch.destination,
      eta: dispatch.estimatedArrival,
      shipments: fullShipments,
    });
  };

  const openContainerManifest = (container: ContainerItem) => {
    const fullShipments = shipments.filter((s) => s.containerId === container.id);
    setPrintManifestData({
      type: 'container',
      referenceNumber: container.containerNumber,
      carrierName: container.shippingLine || container.company?.name || 'Ocean Freight Line',
      origin: container.loadingPort || 'Port of Loading',
      destination: container.destinationPort || 'Port of Destination',
      eta: container.estimatedArrival,
      shipments: fullShipments,
    });
  };

  return (
    <ProtectedRoute>
      <DashboardSurface>
        {/* Page Header */}
        <PageHeader
          showBreadcrumbs
          title="Operations"
          description="Move vehicles from the yard to a dispatch or a container. Volume charts live on Analytics."
          meta={[
            { label: 'Ready', value: readyShipmentsPool.length },
            {
              label: 'Active dispatches',
              value: dispatches.filter((d) => d.status !== 'COMPLETED' && d.status !== 'CANCELLED').length,
            },
            { label: 'Containers', value: containers.length },
            {
              label: 'Yard aging',
              value: shipments.filter((s) => !s.containerId && getDwellDays(s.createdAt) >= 14).length,
              helper: 'Over 14 days',
              pressed: activeFilterTag === 'aging_alert',
              onClick: () => {
                setActiveFilterTag((current) => (current === 'aging_alert' ? 'all' : 'aging_alert'));
              },
            },
          ]}
          actions={
            <div className="flex flex-wrap items-center justify-end gap-2">
              <div className="relative">
                <Button
                  variant="outline"
                  size="sm"
                  aria-expanded={boardToolsOpen}
                  aria-haspopup="menu"
                  onClick={() => setBoardToolsOpen((open) => !open)}
                >
                  {mode === 'flow' ? 'Flow' : mode === 'analytics' ? 'Radar' : 'Board tools'}
                </Button>
                {boardToolsOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 z-20 mt-1 min-w-[140px] rounded-lg border border-[var(--border)] bg-[var(--panel)] p-1 shadow-lg"
                  >
                    <Button
                      variant="ghost"
                      size="sm"
                      role="menuitem"
                      className="!h-auto !w-full !justify-start !rounded-md !px-3 !py-2 !text-sm !font-normal !text-[var(--text-primary)] hover:!bg-[var(--background)]"
                      onClick={() => {
                        setMode('flow');
                        setBoardToolsOpen(false);
                      }}
                    >
                      Flow
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      role="menuitem"
                      className="!h-auto !w-full !justify-start !rounded-md !px-3 !py-2 !text-sm !font-normal !text-[var(--text-primary)] hover:!bg-[var(--background)]"
                      onClick={() => {
                        setMode('analytics');
                        setBoardToolsOpen(false);
                      }}
                    >
                      Radar
                    </Button>
                  </div>
                )}
              </div>
              <Button
                variant="outline"
                size="sm"
                icon={<RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />}
                onClick={handleRefreshBoard}
                disabled={refreshing}
              >
                Sync
              </Button>
              {mode === 'dispatch' && (
                <Button
                  variant="primary"
                  size="sm"
                  icon={<Plus className="w-4 h-4" />}
                  onClick={() => setShowCreateDispatchModal(true)}
                >
                  New Dispatch
                </Button>
              )}
              {mode === 'container' && (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    icon={<Zap className="w-4 h-4 text-[var(--accent-gold-text)]" />}
                    onClick={handleAutoStowByPort}
                    disabled={refreshing}
                  >
                    Auto-Stow by Port
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    icon={<Ship className="w-4 h-4" />}
                    onClick={() => setShowCreateContainerModal(true)}
                  >
                    New Container
                  </Button>
                </>
              )}
            </div>
          }
        />

        {/* Mode Selector, Filters & Search Toolbar */}
        <div className="flex flex-col gap-3 p-4 rounded-2xl bg-[var(--panel)] border border-[var(--border)] shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Mode Switcher Buttons */}
            <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[var(--background)] border border-[var(--border)]">
              <Button
                variant="ghost"
                size="sm"
                aria-pressed={mode === 'dispatch'}
                onClick={() => setMode('dispatch')}
                className={`!h-auto !rounded-lg !px-3 !py-1.5 !text-xs !font-semibold ${
                  mode === 'dispatch'
                    ? '!bg-[rgba(var(--accent-gold-rgb),0.15)] !text-[var(--accent-gold-text)] shadow-[inset_0_0_0_1px_rgba(var(--accent-gold-rgb),0.2)]'
                    : '!text-[var(--text-secondary)] hover:!text-[var(--text-primary)]'
                }`}
              >
                <Truck className="w-4 h-4" />
                <span>Dispatch</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                aria-pressed={mode === 'container'}
                onClick={() => setMode('container')}
                className={`!h-auto !rounded-lg !px-3 !py-1.5 !text-xs !font-semibold ${
                  mode === 'container'
                    ? '!bg-[rgba(var(--accent-gold-rgb),0.15)] !text-[var(--accent-gold-text)] shadow-[inset_0_0_0_1px_rgba(var(--accent-gold-rgb),0.2)]'
                    : '!text-[var(--text-secondary)] hover:!text-[var(--text-primary)]'
                }`}
              >
                <Ship className="w-4 h-4" />
                <span>Containers</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                aria-pressed={mode === 'pipeline'}
                onClick={() => setMode('pipeline')}
                className={`!h-auto !rounded-lg !px-3 !py-1.5 !text-xs !font-semibold ${
                  mode === 'pipeline'
                    ? '!bg-[rgba(var(--accent-gold-rgb),0.15)] !text-[var(--accent-gold-text)] shadow-[inset_0_0_0_1px_rgba(var(--accent-gold-rgb),0.2)]'
                    : '!text-[var(--text-secondary)] hover:!text-[var(--text-primary)]'
                }`}
              >
                <Layers className="w-4 h-4" />
                <span>Pipeline</span>
              </Button>
            </div>

            {/* Search Input */}
            <div className="flex items-center gap-2 flex-1 min-w-[320px]">
              <div className="relative w-full">
                <FormField
                  type="text"
                  size="small"
                  aria-label="Search VIN, make/model, lot #, client, port"
                  placeholder="Search VIN, make/model, lot #, client, port..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  leftIcon={<Search className="w-4 h-4" />}
                  rightElement={
                    <IconButton
                      icon={<Camera className="w-3.5 h-3.5" />}
                      ariaLabel="Scan VIN or Yard QR Code"
                      title="Scan VIN or Yard QR Code"
                      variant="ghost"
                      size="sm"
                      onClick={() => setScannerOpen(true)}
                      className="!h-6 !w-6 !min-w-0 !p-1 !text-[var(--text-secondary)] hover:!text-[var(--accent-gold-text)] hover:!bg-[var(--panel)]"
                    />
                  }
                  className="!rounded-xl !bg-[var(--background)] font-mono"
                />
              </div>
            </div>
            <Button
              variant={filtersOpen ? 'primary' : 'outline'}
              size="sm"
              icon={<SlidersHorizontal className="w-4 h-4" />}
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen((open) => !open)}
            >
              Filter
            </Button>
          </div>
          {!filtersOpen && (activeFilterTag !== 'all' || portFilter !== 'all') && (
            <div className="flex flex-wrap items-center gap-2">
              {activeFilterTag !== 'all' && (
                <Button
                  variant="outline"
                  size="sm"
                  className="!h-auto !rounded-full !px-2.5 !py-1 !text-xs !font-semibold !text-[var(--text-primary)]"
                  onClick={() => setActiveFilterTag('all')}
                >
                  {FILTER_LABELS[activeFilterTag]}
                  <X className="h-3 w-3" />
                  <span className="sr-only">Clear filter</span>
                </Button>
              )}
              {portFilter !== 'all' && (
                <Button
                  variant="outline"
                  size="sm"
                  className="!h-auto !rounded-full !px-2.5 !py-1 !text-xs !font-semibold !text-[var(--text-primary)]"
                  onClick={() => setPortFilter('all')}
                >
                  {portFilter}
                  <X className="h-3 w-3" />
                  <span className="sr-only">Clear port</span>
                </Button>
              )}
            </div>
          )}

          {filtersOpen && (
          <div className="flex items-center justify-between gap-2 flex-wrap pt-2 border-t border-[var(--border)] text-xs">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider mr-1">
                Filter:
              </span>
              <Button
                variant="ghost"
                size="sm"
                aria-pressed={activeFilterTag === 'all'}
                onClick={() => setActiveFilterTag('all')}
                className={`!h-auto !rounded-lg !px-2.5 !py-1 !text-xs !font-semibold ${
                  activeFilterTag === 'all'
                    ? '!bg-[var(--text-primary)] !text-[var(--background)]'
                    : '!bg-[var(--background)] !text-[var(--text-secondary)] hover:!text-[var(--text-primary)] border border-[var(--border)]'
                }`}
              >
                All Ready ({shipments.filter(s => mode === 'dispatch' ? !s.dispatchId : !s.containerId).length})
              </Button>
              <Button
                variant="ghost"
                size="sm"
                aria-pressed={activeFilterTag === 'title_ok'}
                onClick={() => setActiveFilterTag('title_ok')}
                className={`!h-auto !rounded-lg !px-2.5 !py-1 !text-xs !font-semibold ${
                  activeFilterTag === 'title_ok'
                    ? '!bg-emerald-600 !text-white'
                    : '!bg-[var(--background)] !text-emerald-500 border border-emerald-500/30'
                }`}
              >
                <FileCheck className="w-3.5 h-3.5" />
                <span>Title Ready</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                aria-pressed={activeFilterTag === 'title_pending'}
                onClick={() => setActiveFilterTag('title_pending')}
                className={`!h-auto !rounded-lg !px-2.5 !py-1 !text-xs !font-semibold ${
                  activeFilterTag === 'title_pending'
                    ? '!bg-amber-600 !text-white'
                    : '!bg-[var(--background)] !text-amber-500 border border-amber-500/30'
                }`}
              >
                <FileX className="w-3.5 h-3.5" />
                <span>Title Pending (Customs Hold)</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                aria-pressed={activeFilterTag === 'has_keys'}
                onClick={() => setActiveFilterTag('has_keys')}
                className={`!h-auto !rounded-lg !px-2.5 !py-1 !text-xs !font-semibold ${
                  activeFilterTag === 'has_keys'
                    ? '!bg-blue-600 !text-white'
                    : '!bg-[var(--background)] !text-blue-500 border border-blue-500/30'
                }`}
              >
                <Key className="w-3.5 h-3.5" />
                <span>Keys Present</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                aria-pressed={activeFilterTag === 'aging_alert'}
                onClick={() => setActiveFilterTag('aging_alert')}
                className={`!h-auto !rounded-lg !px-2.5 !py-1 !text-xs !font-semibold ${
                  activeFilterTag === 'aging_alert'
                    ? '!bg-red-600 !text-white'
                    : '!bg-[var(--background)] !text-red-500 border border-red-500/30'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Yard Aging &gt; 14 Days</span>
              </Button>
            </div>

            {/* Port Filter Dropdown */}
            {availablePorts.length > 0 && (
              <div className="flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-[var(--accent-gold-text)]" />
                <BareSelect
                  aria-label="Destination port filter"
                  value={portFilter}
                  onChange={(e) => setPortFilter(e.target.value)}
                  options={[
                    { value: 'all', label: 'All Destination Ports' },
                    ...availablePorts.map((p) => ({ value: p, label: p })),
                  ]}
                  className="!w-auto font-mono font-bold cursor-pointer"
                />
              </div>
            )}
          </div>
          )}
        </div>

        {/* WORKSPACE CONTENT */}
        {loading ? (
          <CompactSkeleton />
        ) : mode === 'flow' ? (
          /* ============================================================
             MODE 0: INTERACTIVE VISUAL FLOW STUDIO (WIRE & DRAG CANVAS)
             ============================================================ */
          <OperationsFlowCanvas
            shipments={shipments}
            dispatches={dispatches}
            containers={containers}
            onAssignToDispatch={async (dispatchId, shipmentIds) => {
              const res = await fetch('/api/operations', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  action: 'assign_to_dispatch',
                  targetId: dispatchId,
                  shipmentIds,
                }),
              });
              const data = await res.json();
              if (!res.ok) throw new Error(data.error || 'Failed to assign');
              fetchBoardData();
            }}
            onUnassignFromDispatch={handleUnassignFromDispatch}
            onAssignToContainer={async (containerId, shipmentIds) => {
              const res = await fetch('/api/operations', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  action: 'assign_to_container',
                  targetId: containerId,
                  shipmentIds,
                }),
              });
              const data = await res.json();
              if (!res.ok) throw new Error(data.error || 'Failed to stow in container');
              fetchBoardData();
            }}
            onUnassignFromContainer={handleUnassignFromContainer}
            onInspectShipment={(s) => {
              const fullShipment = shipments.find((item) => item.id === s.id);
              if (fullShipment) setInspectingShipment(fullShipment);
            }}
            onRefresh={handleRefreshBoard}
            onOpenCreateDispatch={() => setShowCreateDispatchModal(true)}
            onOpenCreateContainer={() => setShowCreateContainerModal(true)}
          />
        ) : mode === 'dispatch' ? (
          /* ============================================================
             MODE 1: INLAND DISPATCH ALLOCATION (READY POOL -> DISPATCH LANES)
             ============================================================ */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Column: Ready Vehicles Queue (Pool) */}
            <div className="lg:col-span-4 flex flex-col gap-3">
              <div className="flex items-center justify-between p-3 rounded-xl bg-[var(--panel)] border border-[var(--border)]">
                <div className="flex items-center gap-2">
                  <Package className="w-4 h-4 text-[var(--accent-gold-text)]" />
                  <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
                    Ready Vehicles Pool ({readyShipmentsPool.length})
                  </span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="!h-auto !px-0 !text-[11px] !font-semibold !text-[var(--text-secondary)] hover:!text-[var(--accent-gold-text)]"
                  onClick={selectAllPool}
                >
                  {selectedShipmentIds.length === readyShipmentsPool.length && readyShipmentsPool.length > 0
                    ? 'Deselect All'
                    : 'Select All'}
                </Button>
              </div>

              {/* Vehicle Cards List */}
              <div className="space-y-2.5 max-h-[calc(100vh-280px)] overflow-y-auto pr-1">
                {readyShipmentsPool.length === 0 ? (
                  <div className="p-8 rounded-2xl border-2 border-dashed border-[var(--border)] text-center text-[var(--text-secondary)]">
                    <Package className="w-8 h-8 mx-auto mb-2 opacity-50 text-[var(--accent-gold-text)]" />
                    <p className="text-xs font-bold">No vehicles match current filters</p>
                    <p className="text-[11px] mt-1 opacity-70">Adjust search or tag filters above.</p>
                  </div>
                ) : (
                  readyShipmentsPool.map((s) => {
                    const isSelected = selectedShipmentIds.includes(s.id);
                    const dwellDays = getDwellDays(s.createdAt);

                    return (
                      <div
                        key={s.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, s.id)}
                        className={`group relative p-3 rounded-xl border bg-[var(--panel)] transition-all cursor-grab active:cursor-grabbing hover:shadow-md select-none ${
                          isSelected
                            ? 'border-[var(--accent-gold)] ring-2 ring-[var(--accent-gold)]/30 bg-[var(--accent-gold)]/5'
                            : 'border-[var(--border)] hover:border-[var(--accent-gold)]/60'
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          {/* Selection Checkbox */}
                          <IconButton
                            icon={isSelected ? (
                              <CheckSquare className="w-4 h-4 text-[var(--accent-gold-text)]" />
                            ) : (
                              <Square className="w-4 h-4" />
                            )}
                            ariaLabel={isSelected ? 'Deselect vehicle' : 'Select vehicle'}
                            variant="ghost"
                            size="sm"
                            onClick={(e) => toggleSelectShipment(s.id, e)}
                            className="!mt-0.5 !h-auto !w-auto !min-w-0 !p-0 !text-[var(--text-secondary)] hover:!text-[var(--accent-gold-text)] shrink-0"
                          />

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-1">
                              <h4 className="text-xs font-bold text-[var(--text-primary)] truncate">
                                {s.vehicleYear || ''} {s.vehicleMake || 'Vehicle'} {s.vehicleModel || ''}
                              </h4>
                              {dwellDays >= 14 ? (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-500/10 text-red-500 border border-red-500/30">
                                  {dwellDays}d Dwell
                                </span>
                              ) : (
                                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--background)] border border-[var(--border)] text-[var(--text-secondary)]">
                                  {dwellDays}d
                                </span>
                              )}
                            </div>

                            <div className="mt-1 flex items-center gap-2 text-[11px] font-mono text-[var(--text-secondary)]">
                              <span>VIN: {s.vehicleVIN ? `${s.vehicleVIN.slice(0, 8)}...${s.vehicleVIN.slice(-4)}` : 'N/A'}</span>
                              {s.lotNumber && <span>• Lot #{s.lotNumber}</span>}
                            </div>

                            {/* Tags: Keys, Title, Destination Port */}
                            <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
                              {s.hasKey ? (
                                <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-500 flex items-center gap-0.5">
                                  <Key className="w-2.5 h-2.5" /> Keys
                                </span>
                              ) : (
                                <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-neutral-500/10 text-neutral-400">
                                  No Keys
                                </span>
                              )}

                              {s.hasTitle ? (
                                <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-500 flex items-center gap-0.5">
                                  <FileCheck className="w-2.5 h-2.5" /> Title OK
                                </span>
                              ) : (
                                <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-500 font-bold flex items-center gap-0.5">
                                  <AlertCircle className="w-2.5 h-2.5" /> Title Pending
                                </span>
                              )}

                              {s.destinationPort && (
                                <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded bg-blue-500/10 text-blue-400">
                                  {s.destinationPort.split('(')[0]}
                                </span>
                              )}
                            </div>

                            {s.user?.name && (
                              <p className="mt-1 text-[10px] text-[var(--text-secondary)] truncate">
                                Client: <strong className="text-[var(--text-primary)]">{s.user.name}</strong>
                              </p>
                            )}

                            {/* 1-Tap Quick Assign Button (Mobile / Non-Drag) */}
                            <div className="mt-2 pt-2 border-t border-[var(--border)] flex items-center justify-between">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="!h-auto !px-0 !text-[11px] !font-bold !text-blue-500 hover:!text-blue-400"
                                onClick={() => {
                                  setSingleAssignShipment(s);
                                  setAssignTargetType('dispatch');
                                }}
                              >
                                <Truck className="w-3 h-3" />
                                <span>Assign to Dispatch →</span>
                              </Button>

                              <div className="flex items-center gap-2">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="!h-auto !px-0 !text-[11px] !font-semibold !text-[var(--accent-gold-text)] hover:!brightness-110"
                                  title="Inspect 2D damage blueprint & yard intake"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setInspectingShipment(s);
                                  }}
                                >
                                  <Car className="w-3 h-3" />
                                  <span>Inspect</span>
                                </Button>

                                <Link href={`/dashboard/shipments/${s.id}`} aria-label="View shipment details" style={{ textDecoration: 'none' }}>
                                  <Eye className="w-3.5 h-3.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]" />
                                </Link>
                              </div>
                            </div>
                          </div>

                          <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center self-center text-[var(--text-secondary)]">
                            <GripVertical className="w-4 h-4" />
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Right Column: Dispatch Lanes / Carrier Targets */}
            <div className="lg:col-span-8 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Active Dispatch Lanes ({dispatches.length}) • Drag vehicles or use Quick Assign
                </span>
                <span className="text-xs text-[var(--accent-gold-text)] font-bold flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  Tactile Dropzones Active
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {dispatches.map((dispatch) => {
                  const isDropActive = activeDropTarget === dispatch.id;
                  return (
                    <div
                      key={dispatch.id}
                      onDragOver={(e) => handleDragOver(e, dispatch.id)}
                      onDragLeave={(e) => handleDragLeave(e, dispatch.id)}
                      onDrop={() => handleDropToDispatch(dispatch.id)}
                      className={`p-4 rounded-2xl border transition-all flex flex-col justify-between min-h-[280px] ${
                        isDropActive
                          ? 'border-[var(--accent-gold)] bg-[var(--accent-gold)]/10 ring-4 ring-[var(--accent-gold)]/30 scale-[1.01] shadow-xl'
                          : 'border-[var(--border)] bg-[var(--panel)] shadow-sm'
                      }`}
                    >
                      {/* Dispatch Header */}
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-[var(--text-primary)] font-mono">
                                {dispatch.referenceNumber}
                              </span>
                              <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-blue-500/10 text-blue-500 border border-blue-500/20">
                                {DISPATCH_STATUS_LABELS[dispatch.status as keyof typeof DISPATCH_STATUS_LABELS] || dispatch.status}
                              </span>
                            </div>
                            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                              Carrier: <strong className="text-[var(--text-primary)]">{dispatch.company?.name || 'General Carrier'}</strong>
                            </p>
                          </div>

                          <div className="flex items-center gap-1">
                            <IconButton
                              icon={<Printer className="w-4 h-4" />}
                              ariaLabel="Print Load Order & Gatepass"
                              title="Print Load Order & Gatepass"
                              variant="ghost"
                              size="sm"
                              onClick={() => openDispatchManifest(dispatch)}
                              className="!h-auto !w-auto !min-w-0 !p-1 !rounded-lg !text-[var(--text-secondary)] hover:!text-[var(--text-primary)] hover:!bg-[var(--background)]"
                            />
                            <IconButton
                              icon={<ArrowUpRight className="w-4 h-4" />}
                              ariaLabel="View Dispatch Details"
                              title="View Dispatch Details"
                              variant="ghost"
                              size="sm"
                              href={`/dashboard/dispatches/${dispatch.id}`}
                              className="!h-auto !w-auto !min-w-0 !p-1 !rounded-lg !text-[var(--text-secondary)] hover:!text-[var(--text-primary)] hover:!bg-[var(--background)]"
                            />
                          </div>
                        </div>

                        {/* Route Info */}
                        <div className="mt-3 p-2 rounded-xl bg-[var(--background)] border border-[var(--border)] flex items-center justify-between text-xs">
                          <div className="flex items-center gap-1.5 text-[var(--text-secondary)] truncate">
                            <MapPin className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                            <span className="truncate">{dispatch.origin}</span>
                          </div>
                          <ArrowRight className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0 mx-1" />
                          <div className="flex items-center gap-1.5 text-[var(--text-primary)] font-semibold truncate">
                            <span className="truncate">{dispatch.destination}</span>
                          </div>
                        </div>
                      </div>

                      {/* Assigned Shipments Dropzone Container */}
                      <div className="mt-3 flex-1">
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                            Assigned Vehicles ({dispatch.shipments?.length || 0})
                          </span>
                        </div>

                        <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                          {dispatch.shipments && dispatch.shipments.length > 0 ? (
                            dispatch.shipments.map((item) => (
                              <div
                                key={item.id}
                                className="flex items-center justify-between p-2 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs"
                              >
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <Truck className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                                  <span className="font-bold text-[var(--text-primary)] truncate">
                                    {item.vehicleYear || ''} {item.vehicleMake || ''} {item.vehicleModel || ''}
                                  </span>
                                  {item.vehicleVIN && (
                                    <span className="font-mono text-[10px] text-[var(--text-secondary)]">
                                      ({item.vehicleVIN.slice(-4)})
                                    </span>
                                  )}
                                </div>
                                <IconButton
                                  icon={<X className="w-3.5 h-3.5" />}
                                  ariaLabel="Unassign vehicle from dispatch"
                                  title="Unassign vehicle from dispatch"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleUnassignFromDispatch(item.id)}
                                  className="!h-auto !w-auto !min-w-0 !p-1 !text-[var(--text-secondary)] hover:!text-[var(--error)]"
                                />
                              </div>
                            ))
                          ) : (
                            <div
                              className={`p-4 rounded-xl border-2 border-dashed text-center transition-colors ${
                                isDropActive
                                  ? 'border-[var(--accent-gold)] bg-[var(--accent-gold)]/20 text-[var(--accent-gold-text)] font-bold'
                                  : 'border-[var(--border)] text-[var(--text-secondary)]'
                              }`}
                            >
                              <span className="text-xs">
                                {isDropActive ? '⚡ Drop vehicle(s) here to assign' : 'Drag & drop vehicles here'}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Quick Status Advance Toolbar */}
                      <div className="mt-3 pt-3 border-t border-[var(--border)] flex items-center justify-between gap-2">
                        <span className="text-[10px] text-[var(--text-secondary)] font-mono">
                          ETA: {dispatch.estimatedArrival ? new Date(dispatch.estimatedArrival).toLocaleDateString() : 'TBD'}
                        </span>
                        <div className="flex items-center gap-1">
                          {dispatch.status === 'PENDING' && (
                            <Button
                              size="sm"
                              className="!h-auto !rounded-lg !bg-blue-500 !px-2.5 !py-1 !text-[10px] !font-bold !text-white hover:!bg-blue-600"
                              onClick={() => handleUpdateDispatchStatus(dispatch.id, 'DISPATCHED')}
                            >
                              Dispatch Now
                            </Button>
                          )}
                          {dispatch.status === 'DISPATCHED' && (
                            <Button
                              size="sm"
                              className="!h-auto !rounded-lg !bg-indigo-500 !px-2.5 !py-1 !text-[10px] !font-bold !text-white hover:!bg-indigo-600"
                              onClick={() => handleUpdateDispatchStatus(dispatch.id, 'IN_TRANSIT')}
                            >
                              Mark In Transit
                            </Button>
                          )}
                          {dispatch.status === 'IN_TRANSIT' && (
                            <Button
                              size="sm"
                              className="!h-auto !rounded-lg !bg-emerald-500 !px-2.5 !py-1 !text-[10px] !font-bold !text-white hover:!bg-emerald-600"
                              onClick={() => handleUpdateDispatchStatus(dispatch.id, 'COMPLETED')}
                            >
                              Mark Arrived
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : mode === 'container' ? (
          /* ============================================================
             MODE 2: CONTAINER STOWING (READY POOL -> OCEAN CONTAINERS)
             ============================================================ */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Column: Ready Vehicles Queue (Pool) */}
            <div className="lg:col-span-4 flex flex-col gap-3">
              <div className="flex items-center justify-between p-3 rounded-xl bg-[var(--panel)] border border-[var(--border)]">
                <div className="flex items-center gap-2">
                  <Ship className="w-4 h-4 text-[var(--accent-gold-text)]" />
                  <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
                    Ready to Stow ({readyShipmentsPool.length})
                  </span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="!h-auto !px-0 !text-[11px] !font-semibold !text-[var(--text-secondary)] hover:!text-[var(--accent-gold-text)]"
                  onClick={selectAllPool}
                >
                  {selectedShipmentIds.length === readyShipmentsPool.length && readyShipmentsPool.length > 0
                    ? 'Deselect All'
                    : 'Select All'}
                </Button>
              </div>

              <div className="space-y-2.5 max-h-[calc(100vh-280px)] overflow-y-auto pr-1">
                {readyShipmentsPool.map((s) => {
                  const isSelected = selectedShipmentIds.includes(s.id);
                  const dwellDays = getDwellDays(s.createdAt);

                  return (
                    <div
                      key={s.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, s.id)}
                      className={`group relative p-3 rounded-xl border bg-[var(--panel)] transition-all cursor-grab active:cursor-grabbing hover:shadow-md select-none ${
                        isSelected
                          ? 'border-[var(--accent-gold)] ring-2 ring-[var(--accent-gold)]/30 bg-[var(--accent-gold)]/5'
                          : 'border-[var(--border)] hover:border-[var(--accent-gold)]/60'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <IconButton
                          icon={isSelected ? (
                            <CheckSquare className="w-4 h-4 text-[var(--accent-gold-text)]" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                          ariaLabel={isSelected ? 'Deselect vehicle' : 'Select vehicle'}
                          variant="ghost"
                          size="sm"
                          onClick={(e) => toggleSelectShipment(s.id, e)}
                          className="!mt-0.5 !h-auto !w-auto !min-w-0 !p-0 !text-[var(--text-secondary)] hover:!text-[var(--accent-gold-text)] shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <h4 className="text-xs font-bold text-[var(--text-primary)] truncate">
                              {s.vehicleYear || ''} {s.vehicleMake || 'Vehicle'} {s.vehicleModel || ''}
                            </h4>
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--background)] border border-[var(--border)] text-[var(--text-secondary)]">
                              {dwellDays}d dwell
                            </span>
                          </div>

                          <p className="mt-0.5 text-[11px] font-mono text-[var(--text-secondary)]">
                            VIN: {s.vehicleVIN || 'N/A'}
                          </p>

                          <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                            {s.destinationPort && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--accent-gold)]/10 text-[var(--accent-gold-text)]">
                                Port: {s.destinationPort}
                              </span>
                            )}
                            {s.hasTitle ? (
                              <span className="text-[10px] font-semibold text-emerald-500">✓ Title OK</span>
                            ) : (
                              <span className="text-[10px] font-semibold text-amber-500">⚠️ Title Pending</span>
                            )}
                          </div>

                          {/* 1-Tap Quick Stow Button */}
                          <div className="mt-2 pt-2 border-t border-[var(--border)] flex items-center justify-between">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="!h-auto !px-0 !text-[11px] !font-bold !text-indigo-500 hover:!text-indigo-400"
                              onClick={() => {
                                setSingleAssignShipment(s);
                                setAssignTargetType('container');
                              }}
                            >
                              <Ship className="w-3 h-3" />
                              <span>Stow into Container →</span>
                            </Button>

                            <div className="flex items-center gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="!h-auto !px-0 !text-[11px] !font-semibold !text-[var(--accent-gold-text)] hover:!brightness-110"
                                title="Inspect 2D damage blueprint & yard intake"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setInspectingShipment(s);
                                }}
                              >
                                <Car className="w-3 h-3" />
                                <span>Inspect</span>
                              </Button>

                              <Link href={`/dashboard/shipments/${s.id}`} aria-label="View shipment details" style={{ textDecoration: 'none' }}>
                                <Eye className="w-3.5 h-3.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]" />
                              </Link>
                            </div>
                          </div>
                        </div>
                        <GripVertical className="w-4 h-4 text-[var(--text-secondary)] opacity-0 group-hover:opacity-100 transition-opacity self-center" />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right Column: Ocean Containers Grid */}
            <div className="lg:col-span-8 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Active Ocean Containers ({containers.length}) • Drag vehicles into a container to stow
                </span>
                <span className="text-xs text-[var(--accent-gold-text)] font-bold flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  Stowing Capacity Live
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {containers.map((c) => {
                  const isDropActive = activeDropTarget === c.id;
                  const capacityPct = Math.round(((c.shipments?.length || 0) / c.maxCapacity) * 100);
                  const isFull = (c.shipments?.length || 0) >= c.maxCapacity;

                  return (
                    <div
                      key={c.id}
                      onDragOver={(e) => handleDragOver(e, c.id)}
                      onDragLeave={(e) => handleDragLeave(e, c.id)}
                      onDrop={() => handleDropToContainer(c.id)}
                      className={`p-4 rounded-2xl border transition-all flex flex-col justify-between min-h-[300px] ${
                        isDropActive
                          ? 'border-[var(--accent-gold)] bg-[var(--accent-gold)]/10 ring-4 ring-[var(--accent-gold)]/30 scale-[1.01] shadow-xl'
                          : 'border-[var(--border)] bg-[var(--panel)] shadow-sm'
                      }`}
                    >
                      {/* Container Header */}
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-[var(--text-primary)] font-mono">
                                {c.containerNumber}
                              </span>
                              <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                                {c.status}
                              </span>
                            </div>
                            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                              {c.vesselName || 'Vessel Assigned'} • <strong className="text-[var(--accent-gold-text)]">{c.destinationPort || 'Destination Port'}</strong>
                            </p>
                          </div>

                          <div className="flex items-center gap-1">
                            <IconButton
                              icon={<Printer className="w-4 h-4" />}
                              ariaLabel="Print Container Load Order"
                              title="Print Container Load Order"
                              variant="ghost"
                              size="sm"
                              onClick={() => openContainerManifest(c)}
                              className="!h-auto !w-auto !min-w-0 !p-1 !rounded-lg !text-[var(--text-secondary)] hover:!text-[var(--text-primary)] hover:!bg-[var(--background)]"
                            />
                            <IconButton
                              icon={<ArrowUpRight className="w-4 h-4" />}
                              ariaLabel="View Container Details"
                              title="View Container Details"
                              variant="ghost"
                              size="sm"
                              href={`/dashboard/containers/${c.id}`}
                              className="!h-auto !w-auto !min-w-0 !p-1 !rounded-lg !text-[var(--text-secondary)] hover:!text-[var(--text-primary)] hover:!bg-[var(--background)]"
                            />
                          </div>
                        </div>

                        {/* Capacity Progress Bar */}
                        <div className="mt-3">
                          <div className="flex items-center justify-between text-xs mb-1">
                            <span className="text-[var(--text-secondary)]">Stowing Capacity</span>
                            <span className={`font-bold ${isFull ? 'text-[var(--error)]' : 'text-[var(--accent-gold-text)]'}`}>
                              {c.shipments?.length || 0} / {c.maxCapacity} Vehicles ({capacityPct}%)
                            </span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-[var(--background)] overflow-hidden border border-[var(--border)]">
                            <div
                              className={`h-full transition-all duration-300 ${
                                isFull ? 'bg-[var(--error)]' : 'bg-[var(--accent-gold)]'
                              }`}
                              style={{ width: `${Math.min(capacityPct, 100)}%` }}
                            />
                          </div>
                        </div>

                        {/* 4-Slot Visual Container Stowing Bay Graphic */}
                        <div className="mt-3 p-2 rounded-xl bg-[var(--background)] border border-[var(--border)]">
                          <div className="grid grid-cols-4 gap-1.5">
                            {Array.from({ length: c.maxCapacity }).map((_, slotIdx) => {
                              const vehicleInSlot = c.shipments?.[slotIdx];
                              return (
                                <div
                                  key={slotIdx}
                                  className={`p-1.5 rounded-lg border text-center text-[10px] font-mono truncate transition-all ${
                                    vehicleInSlot
                                      ? 'bg-[var(--panel)] border-[var(--accent-gold)]/40 text-[var(--text-primary)] font-bold'
                                      : 'border-dashed border-[var(--border)] text-[var(--text-secondary)] opacity-60'
                                  }`}
                                  title={vehicleInSlot ? `${vehicleInSlot.vehicleYear || ''} ${vehicleInSlot.vehicleMake || ''} ${vehicleInSlot.vehicleModel || ''}` : `Slot ${slotIdx + 1} Open`}
                                >
                                  {vehicleInSlot ? (
                                    <div className="truncate">
                                      <span>🚗 #{slotIdx + 1}</span>
                                      <p className="truncate text-[10px] text-[var(--text-secondary)]">{vehicleInSlot.vehicleMake || 'Car'}</p>
                                    </div>
                                  ) : (
                                    <span>Empty</span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {/* Stowed Vehicles List */}
                      <div className="mt-3 flex-1">
                        <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
                          {c.shipments && c.shipments.length > 0 ? (
                            c.shipments.map((item) => (
                              <div
                                key={item.id}
                                className="flex items-center justify-between p-2 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs"
                              >
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <Package className="w-3.5 h-3.5 text-[var(--accent-gold-text)] shrink-0" />
                                  <span className="font-bold text-[var(--text-primary)] truncate">
                                    {item.vehicleYear || ''} {item.vehicleMake || ''} {item.vehicleModel || ''}
                                  </span>
                                </div>
                                <IconButton
                                  icon={<X className="w-3.5 h-3.5" />}
                                  ariaLabel="Remove from container"
                                  title="Remove from container"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleUnassignFromContainer(item.id)}
                                  className="!h-auto !w-auto !min-w-0 !p-1 !text-[var(--text-secondary)] hover:!text-[var(--error)]"
                                />
                              </div>
                            ))
                          ) : (
                            <div
                              className={`p-3 rounded-xl border-2 border-dashed text-center transition-colors ${
                                isDropActive
                                  ? 'border-[var(--accent-gold)] bg-[var(--accent-gold)]/20 text-[var(--accent-gold-text)] font-bold'
                                  : 'border-[var(--border)] text-[var(--text-secondary)]'
                              }`}
                            >
                              <span className="text-xs">
                                {isDropActive ? '⚡ Drop vehicle(s) here to stow' : 'Container empty — drag vehicles here'}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : mode === 'pipeline' ? (
          /* ============================================================
             MODE 3: END-TO-END PIPELINE KANBAN (DRAG ACROSS WORKFLOW STAGES)
             ============================================================ */
          <div className="flex items-start gap-4 overflow-x-auto pb-4 no-scrollbar">
            {PIPELINE_COLUMNS.map((col) => {
              const colShipments = shipments.filter((s) => {
                if (col.key === 'ON_HAND') return s.status === 'ON_HAND' || (!s.dispatchId && !s.containerId);
                if (col.key === 'DISPATCHING') return s.status === 'DISPATCHING' || s.dispatchId;
                if (col.key === 'IN_TRANSIT') return s.status === 'IN_TRANSIT' || s.containerId;
                if (col.key === 'ARRIVED_PORT') return s.status === 'ARRIVED_PORT' || s.status === 'CUSTOMS_CLEARANCE';
                if (col.key === 'DELIVERED') return s.status === 'DELIVERED' || s.status === 'RELEASED';
                return s.status === col.key;
              });

              const isDropActive = activeDropTarget === col.key;

              return (
                <div
                  key={col.key}
                  onDragOver={(e) => handleDragOver(e, col.key)}
                  onDragLeave={(e) => handleDragLeave(e, col.key)}
                  onDrop={() => handleDropToPipelineStage(col.key)}
                  className={`w-72 shrink-0 rounded-2xl border bg-[var(--panel)] p-3 transition-all flex flex-col min-h-[500px] ${
                    isDropActive
                      ? 'border-[var(--accent-gold)] bg-[var(--accent-gold)]/10 ring-4 ring-[var(--accent-gold)]/30'
                      : 'border-[var(--border)] shadow-sm'
                  }`}
                >
                  <div className="flex items-center justify-between pb-3 border-b border-[var(--border)] mb-3">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: col.color }} />
                      <h3 className="text-xs font-bold text-[var(--text-primary)]">
                        {col.label}
                      </h3>
                    </div>
                    <span className="px-2 py-0.5 text-xs font-bold font-mono rounded-full bg-[var(--background)] border border-[var(--border)] text-[var(--text-secondary)]">
                      {colShipments.length}
                    </span>
                  </div>

                  <div className="space-y-2.5 flex-1 overflow-y-auto max-h-[calc(100vh-320px)] pr-1">
                    {colShipments.length === 0 ? (
                      <div className="p-6 text-center text-[var(--text-secondary)] text-xs border-2 border-dashed border-[var(--border)] rounded-xl">
                        Drop vehicles here
                      </div>
                    ) : (
                      colShipments.map((s) => (
                        <div
                          key={s.id}
                          draggable
                          onDragStart={(e) => handleDragStart(e, s.id)}
                          className="group p-3 rounded-xl border border-[var(--border)] bg-[var(--background)] hover:border-[var(--accent-gold)] transition-all cursor-grab active:cursor-grabbing hover:shadow-md select-none"
                        >
                          <div className="flex items-start justify-between gap-1">
                            <h4 className="text-xs font-bold text-[var(--text-primary)] truncate">
                              {s.vehicleYear || ''} {s.vehicleMake || 'Vehicle'} {s.vehicleModel || ''}
                            </h4>
                            <Link href={`/dashboard/shipments/${s.id}`} aria-label="View shipment details" style={{ textDecoration: 'none' }}>
                              <Eye className="w-3.5 h-3.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] opacity-0 group-hover:opacity-100 transition-opacity" />
                            </Link>
                          </div>
                          <p className="mt-1 text-[11px] font-mono text-[var(--text-secondary)]">
                            VIN: {s.vehicleVIN ? `${s.vehicleVIN.slice(0, 8)}...` : 'N/A'}
                          </p>
                          <div className="mt-1 flex items-center justify-between text-[10px] text-[var(--text-secondary)]">
                            <span>{s.destinationPort || 'No Port'}</span>
                            <span>{getDwellDays(s.createdAt)}d dwell</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* ============================================================
             MODE 4: YARD RADAR & BOTTLENECK AUDIT (OPERATIONS ANALYTICS)
             ============================================================ */
          <div className="space-y-6">
            <DashboardGrid className="grid-cols-1 md:grid-cols-3">
              <DashboardPanel title="Title & Customs Hold Risk" description="Vehicles blocked from export due to missing original titles">
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-500">
                    <span className="text-xs font-bold">Titles Pending:</span>
                    <span className="text-lg font-mono font-extrabold">
                      {shipments.filter((s) => !s.hasTitle).length}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)]">
                    US Customs requires original titles prior to container loading. Ensure titles are received before stowing.
                  </p>
                </div>
              </DashboardPanel>

              <DashboardPanel title="Yard Aging & Storage Accumulation" description="Vehicles dwelling in warehouse for over 14 days">
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500">
                    <span className="text-xs font-bold">Aging Alerts (&gt;14d):</span>
                    <span className="text-lg font-mono font-extrabold">
                      {shipments.filter((s) => !s.containerId && getDwellDays(s.createdAt) >= 14).length}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Vehicles exceeding 14 days may trigger yard demurrage and storage penalties. Prioritize for dispatch.
                  </p>
                </div>
              </DashboardPanel>

              <DashboardPanel title="Stowing Efficiency" description="Fleet-wide container capacity utilization">
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-400">
                    <span className="text-xs font-bold">Avg Container Load:</span>
                    <span className="text-lg font-mono font-extrabold">
                      {containers.length > 0
                        ? Math.round(
                            (containers.reduce((acc, c) => acc + (c.shipments?.length || 0), 0) /
                              containers.reduce((acc, c) => acc + c.maxCapacity, 0)) *
                              100
                          )
                        : 0}
                      %
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Target is 90%+ utilization per 40ft High Cube container (4 vehicles per container).
                  </p>
                </div>
              </DashboardPanel>
            </DashboardGrid>
          </div>
        )}

        {/* FLOATING BATCH ACTION DOCK (Appears when 1+ vehicles selected) */}
        {selectedShipmentIds.length > 0 && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white px-5 py-3 rounded-2xl shadow-2xl border border-slate-700 flex items-center gap-3 flex-wrap max-w-[calc(100vw-32px)]">
            <div className="flex items-center gap-2 pr-3 border-r border-slate-700">
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--accent-gold)] animate-pulse" />
              <span className="text-xs font-mono font-bold text-slate-200">
                {selectedShipmentIds.length} Vehicle{selectedShipmentIds.length > 1 ? 's' : ''} Selected
              </span>
            </div>

            <Button
              size="sm"
              className="!h-auto !rounded-xl !bg-blue-600 !px-3 !py-1.5 !text-xs !font-bold hover:!bg-blue-500"
              onClick={() => setAssignTargetType('dispatch')}
            >
              <Truck className="w-3.5 h-3.5" />
              <span>Assign to Dispatch</span>
            </Button>

            <Button
              size="sm"
              className="!h-auto !rounded-xl !bg-indigo-600 !px-3 !py-1.5 !text-xs !font-bold hover:!bg-indigo-500"
              onClick={() => setAssignTargetType('container')}
            >
              <Ship className="w-3.5 h-3.5" />
              <span>Stow into Container</span>
            </Button>

            {selectedShipmentIds.length === 1 && (
              <Button
                size="sm"
                className="!h-auto !rounded-xl !bg-amber-600 !px-3 !py-1.5 !text-xs !font-bold hover:!bg-amber-500"
                onClick={() => {
                  const s = shipments.find((u) => u.id === selectedShipmentIds[0]);
                  if (s) setInspectingShipment(s);
                }}
              >
                <Car className="w-3.5 h-3.5" />
                <span>Damage Blueprint</span>
              </Button>
            )}

            <IconButton
              icon={<X className="w-4 h-4" />}
              ariaLabel="Clear selection"
              title="Clear selection"
              variant="ghost"
              size="sm"
              onClick={() => setSelectedShipmentIds([])}
              className="!h-auto !w-auto !min-w-0 !rounded-xl !p-1.5 !text-slate-400 hover:!text-white hover:!bg-slate-800"
            />
          </div>
        )}

        {/* Quick Assign Target Modal (For Touch / Click-to-Assign) */}
        <Modal
          open={Boolean(assignTargetType)}
          onClose={() => {
            setAssignTargetType(null);
            setSingleAssignShipment(null);
          }}
          title={
            assignTargetType === 'dispatch'
              ? `Assign to Dispatch Lane (${singleAssignShipment ? 1 : selectedShipmentIds.length} vehicle(s))`
              : `Stow into Ocean Container (${singleAssignShipment ? 1 : selectedShipmentIds.length} vehicle(s))`
          }
        >
          <div className="space-y-4">
            <p className="text-xs text-[var(--text-secondary)]">
              Select the destination {assignTargetType === 'dispatch' ? 'dispatch lane' : 'container'} to allocate the selected vehicle(s):
            </p>

            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {assignTargetType === 'dispatch' ? (
                dispatches.map((d) => (
                  <Button
                    key={d.id}
                    variant="outline"
                    onClick={() => {
                      if (singleAssignShipment) {
                        setDraggedShipmentIds([singleAssignShipment.id]);
                      }
                      handleDropToDispatch(d.id);
                      setAssignTargetType(null);
                      setSingleAssignShipment(null);
                    }}
                    className="!h-auto !w-full !justify-between !rounded-xl !border-[var(--border)] !bg-[var(--background)] !p-3 !text-left hover:!border-[var(--accent-gold)] hover:!bg-[var(--panel)]"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-xs text-[var(--text-primary)]">{d.referenceNumber}</span>
                        <span className="text-[10px] text-blue-500 font-semibold">({d.company?.name || 'Carrier'})</span>
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">{d.origin} → {d.destination}</p>
                    </div>
                    <span className="text-xs font-bold text-blue-500">Assign →</span>
                  </Button>
                ))
              ) : (
                containers.map((c) => {
                  const isFull = (c.shipments?.length || 0) >= c.maxCapacity;
                  return (
                    <Button
                      key={c.id}
                      variant="outline"
                      disabled={isFull}
                      onClick={() => {
                        if (singleAssignShipment) {
                          setDraggedShipmentIds([singleAssignShipment.id]);
                        }
                        handleDropToContainer(c.id);
                        setAssignTargetType(null);
                        setSingleAssignShipment(null);
                      }}
                      className={`!h-auto !w-full !justify-between !rounded-xl !border-[var(--border)] !bg-[var(--background)] !p-3 !text-left ${
                        isFull
                          ? '!opacity-50 !cursor-not-allowed'
                          : 'hover:!border-[var(--accent-gold)] hover:!bg-[var(--panel)]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-xs text-[var(--text-primary)]">{c.containerNumber}</span>
                          <span className="text-[10px] text-[var(--accent-gold-text)] font-semibold">({c.destinationPort || 'Port'})</span>
                        </div>
                        <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                          Capacity: {c.shipments?.length || 0} / {c.maxCapacity} {isFull ? '(FULL)' : ''}
                        </p>
                      </div>
                      <span className={`text-xs font-bold ${isFull ? 'text-neutral-500' : 'text-indigo-500'}`}>
                        {isFull ? 'Full' : 'Stow →'}
                      </span>
                    </Button>
                  );
                })
              )}
            </div>
          </div>
        </Modal>

        {/* Printable Load Order & Gatepass Manifest Modal */}
        <Modal
          open={Boolean(printManifestData)}
          onClose={() => setPrintManifestData(null)}
          title={`Load Order & Gatepass Manifest (${printManifestData?.referenceNumber || ''})`}
        >
          {printManifestData && (
            <div className="space-y-4 font-sans text-xs">
              {/* Header Box */}
              <div className="p-3 rounded-xl bg-[var(--background)] border border-[var(--border)] space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-[var(--text-primary)]">JACXI LOGISTICS MANIFEST</span>
                  <span className="font-mono font-bold text-xs px-2 py-0.5 rounded bg-[var(--panel)] border">
                    {printManifestData.referenceNumber}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Carrier / Shipping Line: <strong>{printManifestData.carrierName}</strong>
                </p>
                <div className="flex items-center justify-between pt-1 border-t border-[var(--border)] text-[11px]">
                  <span>Origin: <strong>{printManifestData.origin}</strong></span>
                  <span>Destination: <strong>{printManifestData.destination}</strong></span>
                </div>
              </div>

              {/* Vehicles Manifest Table */}
              <div>
                <span className="font-bold uppercase tracking-wider text-[10px] text-[var(--text-secondary)] block mb-1">
                  Loaded Vehicles List ({printManifestData.shipments.length})
                </span>
                <div className="rounded-xl border border-[var(--border)]">
                  <DataTable
                    data={printManifestData.shipments.map((s, idx) => ({ ...s, manifestIndex: idx + 1 }))}
                    keyField="id"
                    showToolbar={false}
                    showFooter={false}
                    zebraStripes={false}
                    enableColumnVisibility={false}
                    stickyHeader={false}
                    borderless
                    forceTableView
                    tableClassName="border-collapse text-[11px] [&_td]:p-2 [&_th]:p-2"
                    columns={[
                      { key: 'manifestIndex', header: '#', render: (_, s) => <span className="font-mono">{s.manifestIndex}</span> },
                      { key: 'vehicleMake', header: 'Vehicle', render: (_, s) => <span className="font-bold">{s.vehicleYear || ''} {s.vehicleMake || ''} {s.vehicleModel || ''}</span> },
                      { key: 'vehicleVIN', header: 'VIN', render: (_, s) => <span className="font-mono text-[10px]">{s.vehicleVIN || 'N/A'}</span> },
                      { key: 'lotNumber', header: 'Lot #', render: (_, s) => <span className="font-mono">{s.lotNumber || '—'}</span> },
                      { key: 'hasKey', header: 'Keys', render: (_, s) => (s.hasKey ? '✓ Yes' : '— No') },
                      { key: 'hasTitle', header: 'Title', render: (_, s) => (s.hasTitle ? '✓ Yes' : '⚠️ Pending') },
                    ]}
                  />
                </div>
              </div>

              {/* Driver & Yard Signature Block */}
              <div className="pt-3 border-t border-[var(--border)] grid grid-cols-2 gap-4 text-[10px]">
                <div className="p-2 rounded border border-dashed text-center">
                  <p className="text-[var(--text-secondary)]">Driver Handoff Signature</p>
                  <div className="h-8" />
                  <p className="border-t pt-1 font-mono">Date: _______________</p>
                </div>
                <div className="p-2 rounded border border-dashed text-center">
                  <p className="text-[var(--text-secondary)]">Yard Dispatcher Signature</p>
                  <div className="h-8" />
                  <p className="border-t pt-1 font-mono">Date: _______________</p>
                </div>
              </div>

              {/* Modal Actions */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border)]">
                <Button variant="outline" onClick={() => setPrintManifestData(null)}>
                  Close
                </Button>
                <Button
                  variant="primary"
                  icon={<Printer className="w-4 h-4" />}
                  onClick={() => window.print()}
                >
                  Print Manifest
                </Button>
              </div>
            </div>
          )}
        </Modal>

        {/* Quick Create Dispatch Modal */}
        <Modal
          open={showCreateDispatchModal}
          onClose={() => setShowCreateDispatchModal(false)}
          title="Create New Inland Dispatch"
        >
          <form onSubmit={handleCreateDispatch} className="space-y-4">
            <Select
              label="Logistics Carrier / Company"
              value={dispatchForm.companyId}
              onChange={(val) => setDispatchForm({ ...dispatchForm, companyId: String(val) })}
              options={companies.map((c) => ({ value: c.id, label: c.name }))}
            />

            <FormField
              label="Origin (Yard / Pickup Location)"
              value={dispatchForm.origin}
              onChange={(e) => setDispatchForm({ ...dispatchForm, origin: e.target.value })}
              placeholder="e.g., USA East Coast Yard"
            />

            <FormField
              label="Destination (Port / Delivery Location)"
              value={dispatchForm.destination}
              onChange={(e) => setDispatchForm({ ...dispatchForm, destination: e.target.value })}
              placeholder="e.g., Port of Newark (USNWK)"
            />

            <FormField
              label="Estimated Arrival (ETA)"
              type="date"
              value={dispatchForm.estimatedArrival}
              onChange={(e) => setDispatchForm({ ...dispatchForm, estimatedArrival: e.target.value })}
            />

            <FormField
              label="Notes / Instructions"
              value={dispatchForm.notes}
              onChange={(e) => setDispatchForm({ ...dispatchForm, notes: e.target.value })}
              placeholder="Optional notes for truck driver or carrier"
            />

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border)]">
              <Button
                variant="outline"
                type="button"
                onClick={() => setShowCreateDispatchModal(false)}
                disabled={creatingDispatch}
              >
                Cancel
              </Button>
              <Button variant="primary" type="submit" disabled={creatingDispatch}>
                {creatingDispatch ? 'Creating...' : 'Create Dispatch Lane'}
              </Button>
            </div>
          </form>
        </Modal>

        {/* Quick Create Container Modal */}
        <Modal
          open={showCreateContainerModal}
          onClose={() => setShowCreateContainerModal(false)}
          title="Create New Ocean Container"
        >
          <form onSubmit={handleCreateContainer} className="space-y-4">
            <FormField
              label="Container Number"
              value={containerForm.containerNumber}
              onChange={(e) => setContainerForm({ ...containerForm, containerNumber: e.target.value })}
              placeholder="e.g., MSKU9048123"
            />

            <FormField
              label="Destination Port"
              value={containerForm.destinationPort}
              onChange={(e) => setContainerForm({ ...containerForm, destinationPort: e.target.value })}
              placeholder="e.g., Port of Jebel Ali (AEJEA)"
            />

            <Select
              label="Ocean Shipping Line (Optional)"
              value={containerForm.companyId}
              onChange={(val) => setContainerForm({ ...containerForm, companyId: String(val) })}
              options={[
                { value: '', label: 'Select Carrier (Optional)' },
                ...companies.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />

            <FormField
              label="Max Capacity (Vehicles)"
              type="number"
              value={containerForm.maxCapacity}
              onChange={(e) => setContainerForm({ ...containerForm, maxCapacity: Number(e.target.value) || 4 })}
            />

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border)]">
              <Button
                variant="outline"
                type="button"
                onClick={() => setShowCreateContainerModal(false)}
                disabled={creatingContainer}
              >
                Cancel
              </Button>
              <Button variant="primary" type="submit" disabled={creatingContainer}>
                {creatingContainer ? 'Creating...' : 'Create Container'}
              </Button>
            </div>
          </form>
        </Modal>

        {/* Vehicle Damage 2D Blueprint & Yard Intake Modal */}
        {inspectingShipment && (
          <VehicleDamageInspectionModal
            isOpen={Boolean(inspectingShipment)}
            onClose={() => setInspectingShipment(null)}
            shipment={{
              id: inspectingShipment.id,
              vehicleYear: inspectingShipment.vehicleYear,
              vehicleMake: inspectingShipment.vehicleMake,
              vehicleModel: inspectingShipment.vehicleModel,
              vehicleVIN: inspectingShipment.vehicleVIN,
              lotNumber: inspectingShipment.lotNumber,
              auctionName: inspectingShipment.auctionName,
              purchaseLocation: inspectingShipment.purchaseLocation,
              hasKey: inspectingShipment.hasKey,
              user: inspectingShipment.user,
            }}
            onInspectionSaved={() => {
              fetchBoardData();
            }}
          />
        )}

        {/* Yard Sticker & VIN Barcode Scanner */}
        <BarcodeScannerModal
          open={scannerOpen}
          onClose={() => setScannerOpen(false)}
          onScan={(scanned) => {
            setScannerOpen(false);
            setSearchQuery(scanned);
            toast.success('Sticker scanned', { description: `Filtering board to: ${scanned}` });
          }}
          title="Scan Yard Sticker or VIN"
          description="Align the QR code sticker or VIN barcode within the camera frame"
        />
      </DashboardSurface>
    </ProtectedRoute>
  );
}
