'use client';
import { formatMoney as formatCurrency } from '@/lib/format';
import { JXBox } from '@/components/design-system/JxCompat';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowLeftRight,
  Bookmark,
  Building2,
  Download,
  Filter,
  GitCompareArrows,
  LayoutDashboard,
  LayoutGrid,
  MapPin,
  Trophy,
} from 'lucide-react';
import PermissionRoute from '@/components/auth/PermissionRoute';
import { DashboardSurface, DashboardPanel, DashboardGrid } from '@/components/dashboard/DashboardSurface';
import {
  Breadcrumbs,
  Button,
  EmptyState,
  SkeletonStatsCard,
  SkeletonTable,
  StatsCard,
  toast,
} from '@/components/design-system';
import CompanyPriceComparisonFilters, {
  countActiveFilters,
  type ComparisonFiltersState,
} from '@/components/finance/CompanyPriceComparisonFilters';
import CompanyPriceComparisonInsights from '@/components/finance/CompanyPriceComparisonInsights';
import { DEFAULT_SHIPPING_RATE_CONFIG, type VehicleRateMultiplier } from '@/lib/shipping-rate-calculator';
import CompanyPriceComparisonPresets from '@/components/finance/CompanyPriceComparisonPresets';
import CompanyPriceComparisonSideBySide from '@/components/finance/CompanyPriceComparisonSideBySide';
import {
  adjustComparisonRows,
  buildCompanyScorecards,
  buildComparisonInsights,
  buildLaneComparisonRows,
  buildStateComparisonRows,
  exportComparisonCsv,
  getRateDelta,
  sortComparisonRows,
  type CompanyPriceSnapshot,
  type ComparisonSortKey,
} from '@/lib/company-price-comparison';
import {
  createDefaultComparisonPresetConfig,
  sanitizePresetConfigForCompanies,
  type ComparisonDisplayMode,
  type ComparisonPresetConfig,
  type ComparisonViewMode,
  type SideBySideRateType,
} from '@/lib/company-price-comparison-presets';
import {
  buildSideBySideRows,
  exportSideBySideCsv,
} from '@/lib/company-price-comparison-side-by-side';

type CompanyPriceRecord = CompanyPriceSnapshot & {
  isActive: boolean;
  fallbackRate: number;
  currency: string;
  vehicleTypes: VehicleRateMultiplier[];
  updatedAt?: string | null;
  activePriceList?: {
    id: string;
    name: string;
    destinationLabel: string;
    sourceFileName: string;
    importedAuctionRateCount: number;
    importedStateRateCount: number;
    createdAt: string;
  } | null;
};

type DisplayMode = ComparisonDisplayMode;

function TabPanel({ children, value, index }: { children: ReactNode; value: number; index: number }) {
  return (
    <div role="tabpanel" hidden={value !== index} id={`comparison-tabpanel-${index}`} aria-labelledby={`comparison-tab-${index}`}>
      {value === index && <JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, paddingTop: '16px'}}>{children}</JXBox>}
    </div>
  );
}

const TAB_OVERVIEW = 0;
const TAB_STATE = 1;
const TAB_LANE = 2;
const TAB_SIDE_BY_SIDE = 3;
const TAB_PRESETS = 4;

const viewModeToTab = (mode: ComparisonViewMode) => {
  if (mode === 'state') return TAB_STATE;
  if (mode === 'lane') return TAB_LANE;
  return TAB_SIDE_BY_SIDE;
};

const formatSignedCurrency = (amount: number) => {
  const prefix = amount > 0 ? '+' : amount < 0 ? '−' : '';
  return `${prefix}${formatCurrency(Math.abs(amount))}`;
};

function RateCell({
  value,
  minRate,
  maxRate,
  hasMultipleRates,
  referenceRate,
  displayMode,
}: {
  value: number | null;
  minRate: number | null;
  maxRate: number | null;
  hasMultipleRates: boolean;
  referenceRate?: number | null;
  displayMode: DisplayMode;
}) {
  if (value === null) {
    return <JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, color: 'var(--text-secondary)'}}>—</JXBox>;
  }

  const delta = referenceRate !== undefined ? getRateDelta(value, referenceRate ?? null) : null;
  const isLowest = hasMultipleRates && minRate !== null && value === minRate && minRate !== maxRate;
  const isHighest = hasMultipleRates && maxRate !== null && value === maxRate && minRate !== maxRate;

  const cellShell = (content: ReactNode) => (
    <JXBox padding="none" border={false} style={{display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-end', paddingLeft: '6px', paddingRight: '6px', paddingTop: '4px', paddingBottom: '4px', borderRadius: '8px', minWidth: '72px', background: isLowest
          ? 'rgba(22, 163, 74, 0.08)'
          : isHighest
          ? 'rgba(220, 38, 38, 0.06)'
          : 'transparent', border: isLowest
          ? '1px solid rgba(22, 163, 74, 0.2)'
          : isHighest
          ? '1px solid rgba(220, 38, 38, 0.15)'
          : '1px solid transparent'}}>
      {content}
    </JXBox>
  );

  if (displayMode === 'delta' && referenceRate !== undefined) {
    if (delta === null) {
      return <JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, color: 'var(--text-secondary)'}}>—</JXBox>;
    }

    if (delta === 0) {
      return cellShell(<JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, color: 'var(--text-secondary)', fontWeight: 600}}>Same</JXBox>);
    }

    return cellShell(
      <JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, fontWeight: 700, color: delta < 0 ? 'rgb(22, 163, 74)' : 'rgb(220, 38, 38)'}}>
        {formatSignedCurrency(delta)}
      </JXBox>,
    );
  }

  return cellShell(
    <>
      <JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, fontWeight: isLowest || isHighest ? 700 : 500, color: isLowest
            ? 'rgb(22, 163, 74)'
            : isHighest
            ? 'rgb(220, 38, 38)'
            : 'var(--text-primary)'}}>
        {formatCurrency(value)}
      </JXBox>
      {delta !== null && delta !== 0 && referenceRate !== undefined && referenceRate !== null && (
        <JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, marginTop: '2px', fontSize: '0.6875rem', color: delta < 0 ? 'rgb(22, 163, 74)' : 'rgb(220, 38, 38)'}}>
          {formatSignedCurrency(delta)}
        </JXBox>
      )}
    </>,
  );
}

function SpreadBar({ spread, maxSpread }: { spread: number | null; maxSpread: number }) {
  if (!spread || spread <= 0) {
    return <JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, color: 'var(--text-secondary)'}}>—</JXBox>;
  }

  const width = Math.max(8, Math.round((spread / maxSpread) * 100));

  return (
    <JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '3.2px'}}>
      <JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, fontWeight: 700}}>{formatCurrency(spread)}</JXBox>
      <JXBox padding="none" border={false} style={{width: '72px', height: '4px', borderRadius: '7992px', backgroundColor: 'rgba(var(--border-rgb), 0.35)', overflow: 'hidden'}}>
        <JXBox padding="none" border={false} style={{width: `${width}%`, height: '100%', borderRadius: '7992px', background: 'linear-gradient(90deg, rgba(var(--accent-gold-rgb), 0.45), var(--accent-gold))'}} />
      </JXBox>
    </JXBox>
  );
}

export default function CompanyPriceComparisonPage() {
  const router = useRouter();
  const [companies, setCompanies] = useState<CompanyPriceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'SHIPPING' | 'DISPATCH' | 'TRANSIT'>('SHIPPING');
  const [selectedCompanyIds, setSelectedCompanyIds] = useState<string[]>([]);
  const [viewMode, setViewMode] = useState<ComparisonViewMode>('state');
  const [sideBySideLeftId, setSideBySideLeftId] = useState('');
  const [sideBySideRightId, setSideBySideRightId] = useState('');
  const [sideBySideRateType, setSideBySideRateType] = useState<SideBySideRateType>('state');
  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [destinationFilter, setDestinationFilter] = useState('');
  const [differencesOnly, setDifferencesOnly] = useState(false);
  const [onlyWithPriceLists, setOnlyWithPriceLists] = useState(true);
  const [completeCoverageOnly, setCompleteCoverageOnly] = useState(false);
  const [minSpread, setMinSpread] = useState('');
  const [sortBy, setSortBy] = useState<ComparisonSortKey>('spread-desc');
  const [vehicleTypeId, setVehicleTypeId] = useState(DEFAULT_SHIPPING_RATE_CONFIG.vehicleTypes[0].id);
  const [referenceCompanyId, setReferenceCompanyId] = useState('');
  const [displayMode, setDisplayMode] = useState<DisplayMode>('absolute');
  const [activeTab, setActiveTab] = useState(TAB_OVERVIEW);
  const [showFilters, setShowFilters] = useState(false);
  const [showCompanies, setShowCompanies] = useState(false);

  const vehicleTypes = DEFAULT_SHIPPING_RATE_CONFIG.vehicleTypes;
  const vehicleMultiplier = vehicleTypes.find((type) => type.id === vehicleTypeId)?.multiplier || 1;

  const fetchCompanies = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({ active: 'true' });
      if (typeFilter !== 'ALL') params.append('companyType', typeFilter);

      const response = await fetch(`/api/finance/companies/price-comparison?${params}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch company price lists');
      }

      const nextCompanies = (data.companies || []) as CompanyPriceRecord[];
      setCompanies(nextCompanies);
      setSelectedCompanyIds((current) => {
        const validIds = new Set(nextCompanies.map((company) => company.id));
        const preserved = current.filter((id) => validIds.has(id));
        if (preserved.length > 0) return preserved;

        const withLists = nextCompanies.filter((company) => company.hasPriceList).map((company) => company.id);
        return withLists.length > 0 ? withLists : nextCompanies.map((company) => company.id);
      });
    } catch (error) {
      console.error(error);
      toast.error(error instanceof Error ? error.message : 'Failed to load company price lists');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchCompanies();
  }, [typeFilter]);

  const destinationOptions = useMemo(() => (
    [...new Set(companies.map((company) => company.destinationLabel).filter(Boolean))].sort()
  ), [companies]);

  const visibleCompanies = useMemo(() => {
    const selected = new Set(selectedCompanyIds);
    return companies
      .filter((company) => selected.has(company.id))
      .filter((company) => !onlyWithPriceLists || company.hasPriceList)
      .filter((company) => !destinationFilter || company.destinationLabel === destinationFilter);
  }, [companies, destinationFilter, onlyWithPriceLists, selectedCompanyIds]);

  useEffect(() => {
    if (referenceCompanyId && !visibleCompanies.some((company) => company.id === referenceCompanyId)) {
      setReferenceCompanyId('');
      setDisplayMode('absolute');
    }
  }, [referenceCompanyId, visibleCompanies]);

  const sideBySideCandidates = useMemo(() => (
    companies.filter((company) => !onlyWithPriceLists || company.hasPriceList)
  ), [companies, onlyWithPriceLists]);

  useEffect(() => {
    if (viewMode !== 'side-by-side' || sideBySideCandidates.length < 2) return;

    const nextLeft = sideBySideLeftId && sideBySideCandidates.some((company) => company.id === sideBySideLeftId)
      ? sideBySideLeftId
      : sideBySideCandidates[0].id;
    const nextRight = sideBySideRightId
      && sideBySideCandidates.some((company) => company.id === sideBySideRightId)
      && sideBySideRightId !== nextLeft
      ? sideBySideRightId
      : sideBySideCandidates.find((company) => company.id !== nextLeft)?.id || '';

    if (nextLeft !== sideBySideLeftId) setSideBySideLeftId(nextLeft);
    if (nextRight !== sideBySideRightId) setSideBySideRightId(nextRight);
  }, [sideBySideCandidates, sideBySideLeftId, sideBySideRightId, viewMode]);

  const comparisonFilterOptions = useMemo(() => ({
    search,
    differencesOnly,
    stateCode: stateFilter,
    completeCoverageOnly,
    minSpread: Number(minSpread) > 0 ? Number(minSpread) : undefined,
  }), [completeCoverageOnly, differencesOnly, minSpread, search, stateFilter]);

  const comparisonRows = useMemo(() => {
    if (viewMode === 'side-by-side') return [];

    const baseRows = viewMode === 'state'
      ? buildStateComparisonRows(visibleCompanies, comparisonFilterOptions)
      : buildLaneComparisonRows(visibleCompanies, comparisonFilterOptions);

    return sortComparisonRows(adjustComparisonRows(baseRows, vehicleMultiplier), sortBy);
  }, [comparisonFilterOptions, sortBy, vehicleMultiplier, viewMode, visibleCompanies]);

  const overviewComparisonRows = useMemo(() => {
    const baseRows = buildStateComparisonRows(visibleCompanies, comparisonFilterOptions);
    return sortComparisonRows(adjustComparisonRows(baseRows, vehicleMultiplier), sortBy);
  }, [comparisonFilterOptions, sortBy, vehicleMultiplier, visibleCompanies]);

  const overviewScorecards = useMemo(
    () => buildCompanyScorecards(visibleCompanies, overviewComparisonRows),
    [overviewComparisonRows, visibleCompanies],
  );

  const overviewInsights = useMemo(
    () => buildComparisonInsights(visibleCompanies, overviewComparisonRows),
    [overviewComparisonRows, visibleCompanies],
  );

  const currentPresetConfig = useMemo<ComparisonPresetConfig>(() => ({
    typeFilter,
    selectedCompanyIds,
    viewMode,
    sideBySideLeftId,
    sideBySideRightId,
    sideBySideRateType,
    search,
    stateFilter,
    destinationFilter,
    differencesOnly,
    onlyWithPriceLists,
    completeCoverageOnly,
    minSpread,
    sortBy,
    vehicleTypeId,
    referenceCompanyId,
    displayMode,
  }), [
    completeCoverageOnly,
    destinationFilter,
    differencesOnly,
    displayMode,
    minSpread,
    onlyWithPriceLists,
    referenceCompanyId,
    search,
    selectedCompanyIds,
    sideBySideLeftId,
    sideBySideRightId,
    sideBySideRateType,
    sortBy,
    stateFilter,
    typeFilter,
    vehicleTypeId,
    viewMode,
  ]);

  const applyPresetConfig = (config: ComparisonPresetConfig) => {
    const sanitized = sanitizePresetConfigForCompanies(config, companies.map((company) => company.id));
    const defaults = createDefaultComparisonPresetConfig();

    setTypeFilter(sanitized.typeFilter || defaults.typeFilter);
    setSelectedCompanyIds(sanitized.selectedCompanyIds);
    setViewMode(sanitized.viewMode || defaults.viewMode);
    setSideBySideLeftId(sanitized.sideBySideLeftId);
    setSideBySideRightId(sanitized.sideBySideRightId);
    setSideBySideRateType(sanitized.sideBySideRateType);
    setSearch(sanitized.search);
    setStateFilter(sanitized.stateFilter);
    setDestinationFilter(sanitized.destinationFilter);
    setDifferencesOnly(sanitized.differencesOnly);
    setOnlyWithPriceLists(sanitized.onlyWithPriceLists);
    setCompleteCoverageOnly(sanitized.completeCoverageOnly);
    setMinSpread(sanitized.minSpread);
    setSortBy(sanitized.sortBy);
    setVehicleTypeId(sanitized.vehicleTypeId);
    setReferenceCompanyId(sanitized.referenceCompanyId);
    setDisplayMode(sanitized.displayMode);
    setActiveTab(viewModeToTab(sanitized.viewMode || defaults.viewMode));
  };

  const handleTabChange = (_: unknown, newTab: number) => {
    setActiveTab(newTab);
    if (newTab === TAB_STATE) setViewMode('state');
    else if (newTab === TAB_LANE) setViewMode('lane');
    else if (newTab === TAB_SIDE_BY_SIDE) setViewMode('side-by-side');
  };

  const comparisonTabs = useMemo(() => [
    { label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
    { label: 'State Rates', icon: <MapPin className="h-4 w-4" /> },
    { label: 'Branch / City', icon: <LayoutGrid className="h-4 w-4" /> },
    { label: 'Side by Side', icon: <ArrowLeftRight className="h-4 w-4" /> },
    { label: 'Presets', icon: <Bookmark className="h-4 w-4" /> },
  ], []);

  const insights = useMemo(
    () => buildComparisonInsights(visibleCompanies, comparisonRows),
    [comparisonRows, visibleCompanies],
  );

  const displayInsights = activeTab === TAB_OVERVIEW || activeTab === TAB_PRESETS || viewMode === 'side-by-side'
    ? overviewInsights
    : insights;

  const displayRows = activeTab === TAB_OVERVIEW || activeTab === TAB_PRESETS || viewMode === 'side-by-side'
    ? overviewComparisonRows
    : comparisonRows;

  const stats = useMemo(() => {
    const withLists = companies.filter((company) => company.hasPriceList).length;
    const spreads = displayRows.map((row) => row.spread ?? 0).filter((spread) => spread > 0);

    return {
      totalCompanies: companies.length,
      withPriceLists: withLists,
      comparedCompanies: visibleCompanies.length,
      comparedRows: displayRows.length,
      differentRows: displayInsights.totalDifferentRows,
      averageSpread: spreads.length
        ? Math.round(spreads.reduce((sum, spread) => sum + spread, 0) / spreads.length)
        : 0,
      maxSpread: displayInsights.maxSpread,
    };
  }, [companies, displayInsights.maxSpread, displayInsights.totalDifferentRows, displayRows, visibleCompanies.length]);

  const leaderCompany = displayInsights.leader
    ? visibleCompanies.find((company) => company.id === displayInsights.leader?.companyId)
    : null;

  const toggleCompany = (companyId: string) => {
    setSelectedCompanyIds((current) => (
      current.includes(companyId)
        ? current.filter((id) => id !== companyId)
        : [...current, companyId]
    ));
  };

  const selectAllCompanies = () => {
    const ids = companies
      .filter((company) => !onlyWithPriceLists || company.hasPriceList)
      .filter((company) => !destinationFilter || company.destinationLabel === destinationFilter)
      .map((company) => company.id);
    setSelectedCompanyIds(ids);
  };

  const clearCompanySelection = () => {
    setSelectedCompanyIds([]);
  };

  const handleExportCsv = () => {
    const vehicleLabel = vehicleTypes.find((type) => type.id === vehicleTypeId)?.label;

    if (viewMode === 'side-by-side') {
      const leftCompany = sideBySideCandidates.find((company) => company.id === sideBySideLeftId);
      const rightCompany = sideBySideCandidates.find((company) => company.id === sideBySideRightId);

      if (!leftCompany || !rightCompany || leftCompany.id === rightCompany.id) {
        toast.error('Select two different companies before exporting');
        return;
      }

      const rows = buildSideBySideRows(leftCompany, rightCompany, sideBySideRateType, {
        search,
        differencesOnly,
        stateCode: stateFilter,
        completeCoverageOnly,
        minSpread: Number(minSpread) > 0 ? Number(minSpread) : undefined,
        sortBy,
        vehicleMultiplier,
      });

      if (!rows.length) {
        toast.error('Nothing to export for the current comparison');
        return;
      }

      const csv = exportSideBySideCsv(leftCompany, rightCompany, rows, sideBySideRateType, { vehicleLabel });
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `company-price-side-by-side-${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      toast.success('Side-by-side comparison exported');
      return;
    }

    if (visibleCompanies.length < 2 || comparisonRows.length === 0) {
      toast.error('Nothing to export for the current comparison');
      return;
    }

    const matrixViewMode = viewMode === 'lane' ? 'lane' : 'state';
    const csv = exportComparisonCsv(visibleCompanies, comparisonRows, matrixViewMode, {
      referenceCompanyId: referenceCompanyId || undefined,
      vehicleLabel,
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `company-price-comparison-${viewMode}-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success('Comparison exported');
  };

  const handleSwapSideBySideCompanies = () => {
    setSideBySideLeftId(sideBySideRightId);
    setSideBySideRightId(sideBySideLeftId);
  };

  const handleFilterChange = <K extends keyof ComparisonFiltersState>(
    key: K,
    value: ComparisonFiltersState[K],
  ) => {
    switch (key) {
      case 'typeFilter': setTypeFilter(value as typeof typeFilter); break;
      case 'search': setSearch(value as string); break;
      case 'stateFilter': setStateFilter(value as string); break;
      case 'destinationFilter': setDestinationFilter(value as string); break;
      case 'vehicleTypeId': setVehicleTypeId(value as string); break;
      case 'referenceCompanyId': setReferenceCompanyId(value as string); break;
      case 'displayMode': setDisplayMode(value as DisplayMode); break;
      case 'sortBy': setSortBy(value as ComparisonSortKey); break;
      case 'minSpread': setMinSpread(value as string); break;
      case 'differencesOnly': setDifferencesOnly(value as boolean); break;
      case 'onlyWithPriceLists': setOnlyWithPriceLists(value as boolean); break;
      case 'completeCoverageOnly': setCompleteCoverageOnly(value as boolean); break;
    }
  };

  const handleResetFilters = () => {
    setSearch('');
    setStateFilter('');
    setDestinationFilter('');
    setReferenceCompanyId('');
    setDisplayMode('absolute');
    setSortBy('spread-desc');
    setMinSpread('');
    setDifferencesOnly(false);
    setOnlyWithPriceLists(true);
    setCompleteCoverageOnly(false);
  };

  const filterState = {
    typeFilter,
    search,
    stateFilter,
    destinationFilter,
    vehicleTypeId,
    referenceCompanyId,
    displayMode,
    sortBy,
    minSpread,
    differencesOnly,
    onlyWithPriceLists,
    completeCoverageOnly,
  };

  const viewModeLabels: Record<ComparisonViewMode, string> = {
    state: 'Matrix: State Rates',
    lane: 'Matrix: Branch / City',
    'side-by-side': 'Side by Side',
  };

  const activeFilterCount = countActiveFilters(filterState);

  const tableMaxSpread = useMemo(
    () => Math.max(...comparisonRows.map((row) => row.spread ?? 0), 1),
    [comparisonRows],
  );

  const renderComparisonToolbar = (options?: { showSwap?: boolean }) => (
    <JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '16px'}}>
      <Button
        variant={showFilters ? 'primary' : 'outline'}
        size="sm"
        icon={<Filter className="w-4 h-4" />}
        onClick={() => setShowFilters((current) => !current)}
      >
        {`Filters${activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}`}
      </Button>
      <Button
        variant={showCompanies ? 'primary' : 'outline'}
        size="sm"
        icon={<Building2 className="w-4 h-4" />}
        onClick={() => setShowCompanies((current) => !current)}
      >
        {`Companies (${selectedCompanyIds.length})`}
      </Button>
      {activeFilterCount > 0 && (
        <Button variant="ghost" size="sm" onClick={handleResetFilters}>
          Reset filters
        </Button>
      )}
      {options?.showSwap && (
        <Button variant="outline" size="sm" icon={<ArrowLeftRight className="w-4 h-4" />} onClick={handleSwapSideBySideCompanies}>
          Swap companies
        </Button>
      )}
      <Button variant="outline" size="sm" icon={<Download className="w-4 h-4" />} onClick={handleExportCsv}>
        Export CSV
      </Button>
    </JXBox>
  );

  const renderFilterPanels = () => {
    if (!showFilters && !showCompanies) return null;

    const sharedFilterProps = {
      companies,
      selectedCompanyIds,
      visibleCompanyCount: visibleCompanies.length,
      loading,
      destinationOptions,
      visibleCompanies,
      filters: filterState,
      onFilterChange: handleFilterChange,
      onToggleCompany: toggleCompany,
      onSelectAllCompanies: selectAllCompanies,
      onClearCompanySelection: clearCompanySelection,
    };

    return (
      <JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, display: 'grid', gap: '12px', marginBottom: '16px'}}>
        {showFilters && (
          <CompanyPriceComparisonFilters {...sharedFilterProps} panel="filters" showActiveChips />
        )}
        {showCompanies && (
          <CompanyPriceComparisonFilters {...sharedFilterProps} panel="companies" showActiveChips={!showFilters} />
        )}
      </JXBox>
    );
  };

  const renderLegendBar = () => (
    <JXBox padding="none" border={false} style={{marginBottom: '12px', paddingLeft: '10px', paddingRight: '10px', paddingTop: '8px', paddingBottom: '8px', borderRadius: '12px', border: '1px solid var(--border)', background: 'var(--background)', fontSize: '0.8125rem', color: 'var(--text-secondary)', display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center'}}>
      <JXBox padding="none" border={false} component="span" style={{backgroundColor: 'transparent', borderRadius: 0, fontWeight: 600, color: 'var(--text-primary)'}}>
        {viewMode === 'side-by-side'
          ? `Duel view · ${sideBySideCandidates.length} available compan${sideBySideCandidates.length === 1 ? 'y' : 'ies'}`
          : `${comparisonRows.length} ${viewMode === 'state' ? 'state' : 'lane'} row${comparisonRows.length === 1 ? '' : 's'} · ${visibleCompanies.length} compan${visibleCompanies.length === 1 ? 'y' : 'ies'}`}
      </JXBox>
      {vehicleMultiplier !== 1 && (
        <JXBox padding="none" border={false} component="span" style={{paddingLeft: '6px', paddingRight: '6px', paddingTop: '2px', paddingBottom: '2px', borderRadius: '7992px', fontSize: '0.75rem', fontWeight: 600, backgroundColor: 'rgba(var(--accent-gold-rgb), 0.1)', color: 'var(--accent-gold)', border: '1px solid rgba(var(--accent-gold-rgb), 0.25)'}}>
          {vehicleMultiplier}x vehicle adjustment
        </JXBox>
      )}
      <JXBox padding="none" border={false} component="span" style={{backgroundColor: 'transparent', borderRadius: 0, marginLeft: 'auto', display: 'inline-flex', gap: '6px', alignItems: 'center'}}>
        <JXBox padding="none" border={false} component="span" style={{paddingLeft: '6px', paddingRight: '6px', paddingTop: '2px', paddingBottom: '2px', borderRadius: '7992px', fontSize: '0.75rem', fontWeight: 600, color: 'rgb(22, 163, 74)', backgroundColor: 'rgba(22, 163, 74, 0.08)', border: '1px solid rgba(22, 163, 74, 0.2)'}}>
          Lowest
        </JXBox>
        <JXBox padding="none" border={false} component="span" style={{paddingLeft: '6px', paddingRight: '6px', paddingTop: '2px', paddingBottom: '2px', borderRadius: '7992px', fontSize: '0.75rem', fontWeight: 600, color: 'rgb(220, 38, 38)', backgroundColor: 'rgba(220, 38, 38, 0.06)', border: '1px solid rgba(220, 38, 38, 0.15)'}}>
          Highest
        </JXBox>
      </JXBox>
    </JXBox>
  );

  const renderMatrixTable = (matrixViewMode: 'state' | 'lane') => {
    if (loading) {
      return <SkeletonTable rows={8} columns={Math.max(visibleCompanies.length + 2, 4)} />;
    }

    if (visibleCompanies.length < 2) {
      return (
        <EmptyState
          icon={<GitCompareArrows />}
          title="Select at least two companies"
          description="Choose two or more carriers with uploaded price lists to start comparing rates."
          action={
            <Button variant="outline" size="sm" onClick={() => { setShowCompanies(true); selectAllCompanies(); }}>
              Select companies
            </Button>
          }
        />
      );
    }

    return (
      <JXBox padding="none" border={false} style={{backgroundColor: 'transparent', border: '1px solid var(--border)', borderRadius: '16px', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.06)'}}>
        <JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, maxHeight: '620px', overflow: 'auto'}}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
            <thead>
              <tr style={{ background: 'var(--panel)', borderBottom: '1px solid var(--border)' }}>
                <th style={{ textAlign: 'left', padding: '12px 14px', minWidth: 220, position: 'sticky', top: 0, left: 0, background: 'var(--panel)', zIndex: 3, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-secondary)' }}>
                  {matrixViewMode === 'state' ? 'State' : 'Lane'}
                </th>
                {visibleCompanies.map((company) => (
                  <th key={company.id} style={{ textAlign: 'right', padding: '12px 14px', minWidth: 150, position: 'sticky', top: 0, background: 'var(--panel)', zIndex: 2 }}>
                    <Link href={`/dashboard/finance/companies/${company.id}`} style={{ color: 'inherit', textDecoration: 'none' }}>
                      <JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, fontWeight: 700}}>{company.name}</JXBox>
                      <JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 500}}>{company.destinationLabel}</JXBox>
                    </Link>
                  </th>
                ))}
                <th style={{ textAlign: 'right', padding: '12px 14px', minWidth: 100, position: 'sticky', top: 0, background: 'var(--panel)', zIndex: 2, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-secondary)' }}>Spread</th>
                <th style={{ textAlign: 'center', padding: '12px 14px', minWidth: 90, position: 'sticky', top: 0, background: 'var(--panel)', zIndex: 2, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-secondary)' }}>Coverage</th>
              </tr>
            </thead>
            <tbody>
              {comparisonRows.length > 0 ? comparisonRows.map((row, rowIndex) => {
                const comparableRates = Object.values(row.rates).filter((value): value is number => value !== null);
                const hasMultipleRates = comparableRates.length > 1;
                const referenceRate = referenceCompanyId ? row.rates[referenceCompanyId] ?? null : undefined;
                const rowBg = rowIndex % 2 === 0 ? 'var(--background)' : 'rgba(var(--text-primary-rgb), 0.015)';

                return (
                  <tr
                    key={row.key}
                    style={{ borderBottom: '1px solid var(--border)', background: rowBg, transition: 'background 0.15s ease' }}
                    onMouseEnter={(event) => { event.currentTarget.style.background = 'rgba(var(--accent-gold-rgb), 0.05)'; }}
                    onMouseLeave={(event) => { event.currentTarget.style.background = rowBg; }}
                  >
                    <td style={{ padding: '10px 14px', position: 'sticky', left: 0, background: 'inherit', zIndex: 1 }}>
                      <JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, fontWeight: 700}}>{row.label}</JXBox>
                      {matrixViewMode === 'lane' && (
                        <JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, fontSize: '0.75rem', color: 'var(--text-secondary)'}}>{row.stateCode}</JXBox>
                      )}
                    </td>
                    {visibleCompanies.map((company) => (
                      <td key={`${row.key}-${company.id}`} style={{ padding: '10px 14px', textAlign: 'right' }}>
                        <RateCell
                          value={row.rates[company.id] ?? null}
                          minRate={row.minRate}
                          maxRate={row.maxRate}
                          hasMultipleRates={hasMultipleRates}
                          referenceRate={referenceRate}
                          displayMode={displayMode}
                        />
                      </td>
                    ))}
                    <td style={{ padding: '10px 14px', textAlign: 'right' }}>
                      <SpreadBar spread={row.spread} maxSpread={tableMaxSpread} />
                    </td>
                    <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                      <JXBox padding="none" border={false} component="span" style={{display: 'inline-flex', paddingLeft: '6px', paddingRight: '6px', paddingTop: '2px', paddingBottom: '2px', borderRadius: '7992px', fontSize: '0.75rem', fontWeight: row.coverageCount < visibleCompanies.length ? 700 : 500, color: row.coverageCount < visibleCompanies.length ? 'rgb(180, 130, 0)' : 'var(--text-secondary)', backgroundColor: row.coverageCount < visibleCompanies.length ? 'rgba(234, 179, 8, 0.12)' : 'transparent', border: row.coverageCount < visibleCompanies.length ? '1px solid rgba(234, 179, 8, 0.25)' : '1px solid transparent'}}>
                        {row.coverageCount}/{visibleCompanies.length}
                      </JXBox>
                    </td>
                  </tr>
                );
              }) : (
                <tr>
                  <td colSpan={visibleCompanies.length + 3}>
                    <EmptyState
                      icon={<GitCompareArrows />}
                      title="No matching rows"
                      description="Try loosening filters, selecting more companies, or uploading price lists on company ledger pages."
                      action={
                        <Button variant="outline" size="sm" onClick={() => { handleResetFilters(); setShowFilters(true); }}>
                          Adjust filters
                        </Button>
                      }
                    />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </JXBox>
      </JXBox>
    );
  };

  const renderStatsGrid = () => (
    loading ? (
      <DashboardGrid className="grid-cols-1 md:grid-cols-2 xl:grid-cols-5 mb-4">
        {Array.from({ length: 5 }).map((_, index) => (
          <SkeletonStatsCard key={index} />
        ))}
      </DashboardGrid>
    ) : (
      <DashboardGrid className="grid-cols-1 md:grid-cols-2 xl:grid-cols-5 mb-4">
        <StatsCard icon={<GitCompareArrows className="w-5 h-5" />} title="Compared" value={stats.comparedCompanies} subtitle={`${stats.withPriceLists} with price lists`} variant="default" delay={0} />
        <StatsCard icon={<Building2 className="w-5 h-5" />} title="Rows Shown" value={stats.comparedRows} subtitle={comparisonTabs[activeTab]?.label ?? viewModeLabels[viewMode]} variant="info" delay={0.05} />
        <StatsCard icon={<GitCompareArrows className="w-5 h-5" />} title="Different Rows" value={stats.differentRows} subtitle="Rows with price gaps" variant="warning" delay={0.1} />
        <StatsCard icon={<GitCompareArrows className="w-5 h-5" />} title="Avg Spread" value={stats.averageSpread ? formatCurrency(stats.averageSpread) : '—'} subtitle={stats.maxSpread ? `Max ${formatCurrency(stats.maxSpread)}` : 'No spreads yet'} variant="success" delay={0.15} />
        <StatsCard icon={<Trophy className="w-5 h-5" />} title="Best Value Leader" value={leaderCompany?.name || '—'} subtitle={displayInsights.leader ? `${displayInsights.leader.wins} row wins` : 'Needs 2+ companies'} variant="default" delay={0.2} />
      </DashboardGrid>
    )
  );

  return (
    <PermissionRoute permission="finance:view">
      <DashboardSurface>
        <JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, paddingLeft: '16px', paddingRight: '16px', paddingTop: '16px'}}>
          <Breadcrumbs />
        </JXBox>

        <DashboardPanel
          title="Company Price Comparison"
          description="Compare imported shipping rate sheets, spot the cheapest carrier, and export results"
          actions={
            <JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, display: 'flex', gap: '8px', flexWrap: 'wrap'}}>
              <Button variant="outline" icon={<ArrowLeft className="w-4 h-4" />} onClick={() => router.push('/dashboard/finance')}>
                Finance
              </Button>
              <Button variant="outline" icon={<Building2 className="w-4 h-4" />} onClick={() => router.push('/dashboard/finance/companies')}>
                Company Ledgers
              </Button>
            </JXBox>
          }
        >
          {renderStatsGrid()}
        </DashboardPanel>

        <JXBox padding="none" border={false} style={{position: 'sticky', top: '0px', zIndex: 15, border: '1px solid var(--border)', borderRadius: '12px', backgroundColor: 'var(--panel)', boxShadow: '0 12px 28px rgba(var(--text-primary-rgb),0.08)', overflow: 'hidden'}}>
          <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-[var(--border)]">
            {comparisonTabs.map((tab, index) => (
              <button
                key={tab.label}
                type="button"
                role="tab"
                id={`comparison-tab-${index}`}
                aria-selected={activeTab === index}
                aria-controls={`comparison-tabpanel-${index}`}
                onClick={() => handleTabChange(null, index)}
                className={`shrink-0 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors flex items-center gap-2 ${activeTab === index ? 'border-[var(--accent-gold)] text-[var(--accent-gold-text)]' : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}
              >
                {tab.icon} {tab.label}
              </button>
            ))}
          
          </div>
        </JXBox>

        <TabPanel value={activeTab} index={TAB_OVERVIEW}>
          <DashboardPanel
            title="Comparison Overview"
            description="High-level stats, leader rankings, and the biggest price gaps across selected carriers"
            actions={
              <Button variant="outline" size="sm" onClick={() => setActiveTab(TAB_STATE)}>
                Open state matrix
              </Button>
            }
          >
            {visibleCompanies.length >= 2 && overviewComparisonRows.length > 0 ? (
              <CompanyPriceComparisonInsights
                visibleCompanies={visibleCompanies}
                scorecards={overviewScorecards}
                insights={overviewInsights}
                formatCurrency={formatCurrency}
              />
            ) : (
              <EmptyState
                icon={<LayoutDashboard />}
                title="No comparison data yet"
                description="Select at least two companies and open a comparison tab to populate the overview."
                action={
                  <JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center'}}>
                    <Button variant="outline" size="sm" onClick={() => { setActiveTab(TAB_PRESETS); setShowCompanies(true); }}>
                      Configure companies
                    </Button>
                    <Button variant="primary" size="sm" onClick={() => setActiveTab(TAB_STATE)}>
                      Start comparing
                    </Button>
                  </JXBox>
                }
              />
            )}
          </DashboardPanel>
        </TabPanel>

        <TabPanel value={activeTab} index={TAB_STATE}>
          <DashboardPanel
            title="State Rate Matrix"
            description="Compare per-state shipping rates across all selected companies"
          >
            {renderComparisonToolbar()}
            {renderFilterPanels()}
            {renderLegendBar()}
            {renderMatrixTable('state')}
          </DashboardPanel>
        </TabPanel>

        <TabPanel value={activeTab} index={TAB_LANE}>
          <DashboardPanel
            title="Branch / City Matrix"
            description="Compare lane-level auction rates by branch, city, and loading point"
          >
            {renderComparisonToolbar()}
            {renderFilterPanels()}
            {renderLegendBar()}
            {renderMatrixTable('lane')}
          </DashboardPanel>
        </TabPanel>

        <TabPanel value={activeTab} index={TAB_SIDE_BY_SIDE}>
          <DashboardPanel
            title="Side by Side Comparison"
            description="Head-to-head duel between two carriers across overlapping rate rows"
          >
            {renderComparisonToolbar({ showSwap: true })}
            {renderFilterPanels()}
            {renderLegendBar()}
            {loading ? (
              <SkeletonTable rows={6} columns={3} />
            ) : (
              <CompanyPriceComparisonSideBySide
                companies={sideBySideCandidates}
                leftCompanyId={sideBySideLeftId}
                rightCompanyId={sideBySideRightId}
                rateType={sideBySideRateType}
                onLeftCompanyChange={setSideBySideLeftId}
                onRightCompanyChange={setSideBySideRightId}
                onRateTypeChange={setSideBySideRateType}
                search={search}
                stateFilter={stateFilter}
                differencesOnly={differencesOnly}
                completeCoverageOnly={completeCoverageOnly}
                minSpread={minSpread}
                sortBy={sortBy}
                vehicleMultiplier={vehicleMultiplier}
                formatCurrency={formatCurrency}
                formatSignedCurrency={formatSignedCurrency}
              />
            )}
          </DashboardPanel>
        </TabPanel>

        <TabPanel value={activeTab} index={TAB_PRESETS}>
          <DashboardPanel
            title="Presets & Setup"
            description="Save comparison configurations and manage company selection and filters"
          >
            <CompanyPriceComparisonPresets
              currentConfig={currentPresetConfig}
              onApply={applyPresetConfig}
            />
            <JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, marginTop: '16px'}}>
              <CompanyPriceComparisonFilters
                companies={companies}
                selectedCompanyIds={selectedCompanyIds}
                visibleCompanyCount={visibleCompanies.length}
                loading={loading}
                destinationOptions={destinationOptions}
                visibleCompanies={visibleCompanies}
                filters={filterState}
                panel="all"
                onFilterChange={handleFilterChange}
                onToggleCompany={toggleCompany}
                onSelectAllCompanies={selectAllCompanies}
                onClearCompanySelection={clearCompanySelection}
              />
            </JXBox>
            {activeFilterCount > 0 && (
              <JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, marginTop: '12px'}}>
                <Button variant="ghost" size="sm" onClick={handleResetFilters}>
                  Reset all filters
                </Button>
              </JXBox>
            )}
          </DashboardPanel>
        </TabPanel>
      </DashboardSurface>
    </PermissionRoute>
  );
}