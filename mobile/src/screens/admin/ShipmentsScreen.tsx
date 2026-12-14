import React, { useState } from 'react';
import { View, StyleSheet, FlatList } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { shipmentsApi } from '../../api/shipments';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { ErrorState } from '../../components/shared/ErrorState';
import { EmptyState } from '../../components/shared/EmptyState';
import { AppTopBar } from '../../components/shared/AppTopBar';
import { AppIcon } from '../../components/shared/AppIcon';
import { ListPaginationFooter } from '../../components/shared/ListPaginationFooter';
import { SectionHeader } from '../../components/shared/SectionHeader';
import { ShipmentCard } from '../../components/shared/ShipmentCard';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { useAppTheme } from '../../hooks/useAppTheme';
import { Spacing } from '../../constants/spacing';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AdminStackParamList } from '../../navigation/AdminNavigator';
import { MOBILE_LIST_PAGE_SIZE } from '../../constants/pagination';

type NavigationProp = NativeStackNavigationProp<AdminStackParamList>;

const ShipmentsScreen: React.FC = () => {
  const { colors } = useAppTheme();
  const navigation = useNavigation<NavigationProp>();
  const [search, setSearch] = useState('');

  const query = useInfiniteQuery({
    queryKey: ['shipments', 'admin', search],
    initialPageParam: 1,
    placeholderData: keepPreviousData,
    queryFn: ({ pageParam }) =>
      shipmentsApi.getShipments({ search }, { page: pageParam, pageSize: MOBILE_LIST_PAGE_SIZE }),
    getNextPageParam: (lastPage) =>
      lastPage.page * lastPage.pageSize < lastPage.total ? lastPage.page + 1 : undefined,
  });

  const shipments = query.data?.pages.flatMap((page) => page.data) || [];
  const totalShipments = query.data?.pages[0]?.total || 0;

  const loadMore = () => {
    if (query.hasNextPage && !query.isFetchingNextPage) {
      void query.fetchNextPage();
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.content}>
        <AppTopBar section="Shipments" />

        <SectionHeader
          title="Shipments"
          meta={[{ label: 'Total', value: totalShipments }]}
          action={
            <Button
              title="+ New"
              size="sm"
              onPress={() => navigation.navigate('ShipmentCreate')}
            />
          }
        />

        <Input
          accessibilityLabel="Search shipments"
          placeholder="Search by VIN, vehicle, or customer…"
          value={search}
          onChangeText={setSearch}
          leftIcon={<AppIcon name="search" size={18} color={colors.textTertiary} />}
          returnKeyType="search"
          autoCapitalize="none"
          autoCorrect={false}
          containerStyle={styles.search}
        />

        {query.isPending ? (
          <LoadingSpinner />
        ) : query.error ? (
          <ErrorState message={(query.error as any).message} onRetry={query.refetch} />
        ) : (
          <FlatList
            data={shipments}
            renderItem={({ item }) => (
              <ShipmentCard
                shipment={item}
                onPress={() => navigation.navigate('ShipmentDetail', { id: item.id })}
                showCustomer
              />
            )}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.list}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            ListEmptyComponent={
              <EmptyState
                icon="shipments"
                title={search.trim() ? 'No matching shipments' : 'No shipments yet'}
                description={
                  search.trim()
                    ? 'Try a different VIN, vehicle, or customer, or clear the search.'
                    : 'Shipments will appear here once they are created.'
                }
              />
            }
            ListFooterComponent={
              shipments.length > 0 ? (
                <ListPaginationFooter
                  loadedCount={shipments.length}
                  totalCount={totalShipments}
                  hasNextPage={query.hasNextPage}
                  isFetchingNextPage={query.isFetchingNextPage}
                  onLoadMore={loadMore}
                />
              ) : null
            }
            onEndReached={loadMore}
            onEndReachedThreshold={0.5}
            onRefresh={query.refetch}
            refreshing={query.isRefetching && !query.isFetchingNextPage}
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { flex: 1, padding: Spacing.base },
  search: { marginBottom: Spacing.sm },
  list: { paddingBottom: Spacing.xl },
});

export default ShipmentsScreen;
