import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { AppTopBar } from '../../components/shared/AppTopBar';
import { DateField } from '../../components/ui/DateField';
import { EmptyState } from '../../components/shared/EmptyState';
import { ErrorState } from '../../components/shared/ErrorState';
import { ListPaginationFooter } from '../../components/shared/ListPaginationFooter';
import { SectionHeader } from '../../components/shared/SectionHeader';
import { ShipmentCard } from '../../components/shared/ShipmentCard';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { Modal } from '../../components/ui/Modal';
import { BorderRadius, Spacing } from '../../constants/spacing';
import { MOBILE_LIST_PAGE_SIZE } from '../../constants/pagination';
import { Typography } from '../../constants/typography';
import { useAppTheme } from '../../hooks/useAppTheme';
import { MobileShipmentSearchFilters, searchApi } from '../../api/search';
import { Shipment } from '../../types/shipment';
import { addRecentSearch, buildRecentSearch, hasActiveSearch, type RecentSearch } from '../../utils/searchState';
import { loadRecentSearches, loadSearchState, saveRecentSearches, saveSearchState } from '../../utils/searchStateStorage';

const SHIPMENT_STATUSES = [
  { value: 'ON_HAND', label: 'On Hand' },
  { value: 'DISPATCHING', label: 'Dispatching' },
  { value: 'IN_TRANSIT', label: 'In Transit' },
  { value: 'RELEASED', label: 'Released' },
  { value: 'IN_TRANSIT_TO_DESTINATION', label: 'Destination Transit' },
  { value: 'DELIVERED', label: 'Delivered' },
];

const WORKFLOW_STAGES = [
  { value: 'DISPATCHING', label: 'Dispatching' },
  { value: 'SHIPPING', label: 'Shipping' },
  { value: 'TRANSIT_DELIVERY', label: 'Transit / Delivery' },
  { value: 'DELIVERED', label: 'Delivered' },
];

type SearchMode = 'replace' | 'append';

function mergeShipments(current: Shipment[], incoming: Shipment[]): Shipment[] {
  const seen = new Set(current.map((shipment) => shipment.id));
  return [...current, ...incoming.filter((shipment) => !seen.has(shipment.id))];
}

const SearchScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const { colors } = useAppTheme();
  const [query, setQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState<MobileShipmentSearchFilters>({});
  const [results, setResults] = useState<Shipment[]>([]);
  const [recentSearches, setRecentSearches] = useState<RecentSearch[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestIdRef = useRef(0);

  const activeFilters = useMemo<MobileShipmentSearchFilters>(
    () => ({ ...filters, query: query.trim() || undefined }),
    [filters, query],
  );

  const activeFiltersCount = useMemo(() => {
    return [
      filters.status,
      filters.workflowStage,
      filters.yardReceived,
      filters.dateFrom,
      filters.dateTo,
      filters.minPrice,
      filters.maxPrice,
    ].filter(Boolean).length;
  }, [filters]);

  const hasSearchInput = Boolean(query.trim()) || activeFiltersCount > 0;

  const performSearch = useCallback(async (
    nextFilters: MobileShipmentSearchFilters,
    nextPage: number,
    mode: SearchMode,
  ) => {
    const normalizedFilters = { ...nextFilters, query: nextFilters.query?.trim() || undefined };

    if (!hasActiveSearch(normalizedFilters)) {
      requestIdRef.current += 1;
      setResults([]);
      setTotal(0);
      setPage(1);
      setHasMore(false);
      setHasSearched(false);
      setError(null);
      setLoading(false);
      setLoadingMore(false);
      return;
    }

    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;

    if (mode === 'replace') {
      setLoading(true);
    } else {
      setLoadingMore(true);
    }
    setError(null);

    try {
      const response = await searchApi.searchShipments(normalizedFilters, {
        page: nextPage,
        limit: MOBILE_LIST_PAGE_SIZE,
      });

      if (requestId !== requestIdRef.current) return;

      setResults((current) => (
        mode === 'append' ? mergeShipments(current, response.shipments) : response.shipments
      ));
      setTotal(response.totalShipments);
      setPage(response.page);
      setHasMore(response.page * response.limit < response.totalShipments);
      setHasSearched(true);

      if (nextPage === 1) {
        const recentSearch = buildRecentSearch(normalizedFilters.query ?? '', normalizedFilters);
        if (recentSearch) {
          setRecentSearches((current) => addRecentSearch(current, recentSearch));
        }
      }
    } catch (searchError: any) {
      if (requestId !== requestIdRef.current) return;

      setError(searchError?.message || 'Unable to search right now.');
      setHasSearched(true);
      if (mode === 'replace') {
        setResults([]);
        setTotal(0);
        setHasMore(false);
      }
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    const restoreSearch = async () => {
      const [storedSearch, storedRecentSearches] = await Promise.all([
        loadSearchState().catch(() => ({ query: '', filters: {} })),
        loadRecentSearches().catch(() => []),
      ]);

      if (cancelled) return;
      setQuery(storedSearch.query);
      setFilters(storedSearch.filters);
      setRecentSearches(storedRecentSearches);
      setHydrated(true);
    };

    void restoreSearch();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;

    requestIdRef.current += 1;
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    void saveSearchState({ query: query.trim(), filters }).catch(() => {});

    timerRef.current = setTimeout(() => {
      void performSearch(activeFilters, 1, 'replace');
    }, 300);

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, [activeFilters, filters, hydrated, performSearch, query]);

  useEffect(() => {
    if (!hydrated) return;
    void saveRecentSearches(recentSearches).catch(() => {});
  }, [hydrated, recentSearches]);

  useEffect(() => () => {
    requestIdRef.current += 1;
  }, []);

  const retry = () => {
    void performSearch(activeFilters, 1, 'replace');
  };

  const loadMore = () => {
    if (!hasMore || loading || loadingMore) return;
    void performSearch(activeFilters, page + 1, 'append');
  };

  const submitSearch = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    void performSearch(activeFilters, 1, 'replace');
  };

  const updateFilter = (key: keyof MobileShipmentSearchFilters, value: MobileShipmentSearchFilters[keyof MobileShipmentSearchFilters]) => {
    setFilters((current) => ({
      ...current,
      [key]: value || undefined,
    }));
  };

  const clearFilters = () => {
    setFilters({});
    setQuery('');
    setShowFilters(false);
  };

  const applyRecentSearch = (recentSearch: RecentSearch) => {
    setQuery(recentSearch.query);
    setFilters(recentSearch.filters);
    setShowFilters(false);
  };

  const renderChip = (
    label: string,
    selected: boolean,
    onPress: () => void,
  ) => (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      key={label}
      activeOpacity={0.85}
      onPress={onPress}
      style={[
        styles.filterChip,
        {
          backgroundColor: selected ? `${colors.accent}1A` : colors.panel,
          borderColor: selected ? `${colors.accent}60` : colors.border,
        },
      ]}
    >
      <Text style={[styles.filterChipText, { color: selected ? colors.accent : colors.textPrimary }]}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.content}>
        <AppTopBar section="Search" detail="Find shipments by VIN, vehicle, lot, auction, or container terms" showBack />

        <SectionHeader
          title="Smart Global Search"
          description="Search shipment records across the mobile workspace using the same backend search service and advanced filters as web."
          meta={[
            { label: 'Matches', value: total },
            { label: 'Loaded', value: results.length },
            { label: 'Filters', value: activeFiltersCount, intent: activeFiltersCount > 0 ? 'warning' : 'default' },
          ]}
          action={
            <View style={styles.headerActions}>
              <Button title={activeFiltersCount > 0 ? `Filters (${activeFiltersCount})` : 'Filters'} size="sm" variant="secondary" onPress={() => setShowFilters((current) => !current)} />
              {hasSearchInput ? <Button title="Clear" size="sm" variant="ghost" onPress={clearFilters} /> : null}
            </View>
          }
        />

        <Input
          placeholder="Search by VIN, make, model, lot number, or container..."
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={submitSearch}
          returnKeyType="search"
          autoCapitalize="none"
          autoCorrect={false}
          containerStyle={styles.search}
        />

        <Modal
          visible={showFilters}
          onClose={() => setShowFilters(false)}
          title="Smart Filters"
          subtitle="Narrow results by shipment status, workflow stage, yard receipt, date range, and price band."
        >
          <View style={styles.filtersBody}>

            <Text style={[styles.filterGroupLabel, { color: colors.textSecondary }]}>Status</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
              {renderChip('All', !filters.status, () => updateFilter('status', undefined))}
              {SHIPMENT_STATUSES.map((option) =>
                renderChip(option.label, filters.status === option.value, () => updateFilter('status', filters.status === option.value ? undefined : option.value))
              )}
            </ScrollView>

            <Text style={[styles.filterGroupLabel, { color: colors.textSecondary }]}>Workflow Stage</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
              {renderChip('All', !filters.workflowStage, () => updateFilter('workflowStage', undefined))}
              {WORKFLOW_STAGES.map((option) =>
                renderChip(option.label, filters.workflowStage === option.value, () => updateFilter('workflowStage', filters.workflowStage === option.value ? undefined : option.value))
              )}
            </ScrollView>

            <Text style={[styles.filterGroupLabel, { color: colors.textSecondary }]}>Yard Received</Text>
            <View style={styles.filterRowWrap}>
              {renderChip('Any', !filters.yardReceived, () => updateFilter('yardReceived', undefined))}
              {renderChip('Received', filters.yardReceived === 'true', () => updateFilter('yardReceived', filters.yardReceived === 'true' ? undefined : 'true'))}
            </View>

            <View style={styles.dateGrid}>
              <DateField label="Date From" value={filters.dateFrom || ''} onChange={(value) => updateFilter('dateFrom', value)} containerStyle={styles.dateField} />
              <DateField label="Date To" value={filters.dateTo || ''} onChange={(value) => updateFilter('dateTo', value)} containerStyle={styles.dateField} />
            </View>

            <View style={styles.priceRow}>
              <Input
                label="Min Price"
                placeholder="0"
                value={filters.minPrice || ''}
                onChangeText={(value) => updateFilter('minPrice', value.replace(/[^0-9.]/g, ''))}
                keyboardType="decimal-pad"
                containerStyle={styles.priceInput}
              />
              <Input
                label="Max Price"
                placeholder="10000"
                value={filters.maxPrice || ''}
                onChangeText={(value) => updateFilter('maxPrice', value.replace(/[^0-9.]/g, ''))}
                keyboardType="decimal-pad"
                containerStyle={styles.priceInput}
              />
            </View>
            <View style={styles.filterActions}>
              <Button title="Clear All" variant="secondary" onPress={clearFilters} />
              <Button title="Show Results" onPress={() => setShowFilters(false)} />
            </View>
          </View>
        </Modal>

        {!hasSearchInput ? (
          <View style={[styles.helperCard, { backgroundColor: colors.panel, borderColor: colors.border }]}>
            <Text style={[styles.helperTitle, { color: colors.textPrimary }]}>Search your workspace</Text>
            <Text style={[styles.helperText, { color: colors.textSecondary }]}>Results are role-aware. Customers only see their own shipments, while admins can search across the workspace. Your last query and filters are restored automatically.</Text>

            {recentSearches.length > 0 ? (
              <>
                <View style={styles.recentHeader}>
                  <Text style={[styles.recentTitle, { color: colors.textPrimary }]}>Recent searches</Text>
                  <Button title="Clear" size="sm" variant="ghost" onPress={() => setRecentSearches([])} />
                </View>
                <View style={styles.recentList}>
                  {recentSearches.map((recentSearch) => (
                    <TouchableOpacity
                      key={recentSearch.id}
                      accessibilityRole="button"
                      accessibilityLabel={`Repeat search: ${recentSearch.label}`}
                      onPress={() => applyRecentSearch(recentSearch)}
                      style={[styles.recentChip, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}
                    >
                      <Text numberOfLines={1} style={[styles.recentChipText, { color: colors.textPrimary }]}>{recentSearch.label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            ) : null}
          </View>
        ) : null}

        {loading ? (
          results.length > 0 ? (
            <View style={styles.updatingRow} accessibilityLiveRegion="polite">
              <ActivityIndicator size="small" color={colors.accent} />
              <Text style={[styles.updatingText, { color: colors.textSecondary }]}>Updating results…</Text>
            </View>
          ) : (
            <LoadingSpinner />
          )
        ) : null}

        {!loading && error && results.length === 0 ? <ErrorState message={error} onRetry={retry} /> : null}

        {(!loading || results.length > 0) && (!error || results.length > 0) ? (
          <FlatList
            style={styles.resultsList}
            data={results}
            renderItem={({ item }) => (
              <ShipmentCard shipment={item} onPress={() => navigation.navigate('ShipmentDetail', { id: item.id })} showCustomer />
            )}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.list}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            ListEmptyComponent={
              hasSearched ? (
                <EmptyState
                  icon="shipments"
                  title="No Matches Found"
                  description="Try a VIN, vehicle make/model, auction name, container search term, or remove a filter."
                />
              ) : null
            }
            ListFooterComponent={
              error && results.length > 0 ? (
                <View style={styles.footerError}>
                  <Text style={[styles.footerErrorText, { color: colors.error }]}>{error}</Text>
                  <Button title="Retry Load More" size="sm" variant="secondary" onPress={loadMore} />
                </View>
              ) : hasSearched && results.length > 0 ? (
                <ListPaginationFooter
                  loadedCount={results.length}
                  totalCount={total}
                  hasNextPage={hasMore}
                  isFetchingNextPage={loadingMore}
                  onLoadMore={loadMore}
                />
              ) : null
            }
            onEndReached={loadMore}
            onEndReachedThreshold={0.5}
            showsVerticalScrollIndicator={false}
          />
        ) : null}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { flex: 1, padding: Spacing.base },
  search: { marginBottom: Spacing.base },
  headerActions: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  filtersBody: {
    gap: Spacing.xs,
  },
  filterActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.base,
  },
  updatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
  },
  updatingText: {
    fontSize: Typography.fontSize.sm,
  },
  filterGroupLabel: {
    fontSize: Typography.fontSize.xs,
    fontWeight: Typography.fontWeight.semibold,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: Spacing.xs,
  },
  filterRow: {
    gap: Spacing.sm,
    paddingRight: Spacing.base,
    marginBottom: Spacing.base,
  },
  filterRowWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginBottom: Spacing.base,
  },
  filterChip: {
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: BorderRadius.full,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
  },
  filterChipText: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.semibold,
  },
  dateGrid: {
    marginBottom: Spacing.sm,
  },
  dateField: {
    marginBottom: Spacing.sm,
  },
  priceRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  priceInput: {
    flex: 1,
  },
  helperCard: {
    borderWidth: 1,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.lg,
    borderRadius: 16,
    marginBottom: Spacing.base,
  },
  helperTitle: {
    fontSize: Typography.fontSize.lg,
    fontWeight: Typography.fontWeight.bold,
    marginBottom: Spacing.xs,
  },
  helperText: {
    fontSize: Typography.fontSize.sm,
    lineHeight: 20,
  },
  recentHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: Spacing.base,
  },
  recentTitle: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.semibold,
  },
  recentList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  recentChip: {
    borderWidth: 1,
    borderRadius: BorderRadius.full,
    maxWidth: '100%',
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
  },
  recentChipText: {
    fontSize: Typography.fontSize.sm,
    maxWidth: 240,
  },
  resultsList: {
    flex: 1,
  },
  list: {
    paddingBottom: Spacing['2xl'],
  },
  footerError: {
    alignItems: 'center',
    gap: Spacing.sm,
    paddingBottom: Spacing.xl,
    paddingTop: Spacing.sm,
  },
  footerErrorText: {
    fontSize: Typography.fontSize.sm,
    textAlign: 'center',
  },
});

export default SearchScreen;
