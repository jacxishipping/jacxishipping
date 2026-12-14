import React, { useState } from 'react';
import { Alert, FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDeleteNotification, useInfiniteNotifications, useMarkAllNotificationsAsRead, useMarkNotificationAsRead } from '../../hooks/useNotifications';
import { AppTopBar } from '../../components/shared/AppTopBar';
import { ListPaginationFooter } from '../../components/shared/ListPaginationFooter';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { ErrorState } from '../../components/shared/ErrorState';
import { EmptyState } from '../../components/shared/EmptyState';
import { NotificationCard } from '../../components/shared/NotificationCard';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { useAppTheme } from '../../hooks/useAppTheme';
import { Typography } from '../../constants/typography';
import { Spacing } from '../../constants/spacing';
import { Notification } from '../../types/api';

type NotificationFilter = 'all' | 'unread' | 'errors';

const FILTER_OPTIONS: { value: NotificationFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'unread', label: 'Unread' },
  { value: 'errors', label: 'Errors' },
];

const NotificationsScreen: React.FC = () => {
  const { colors } = useAppTheme();
  const [filter, setFilter] = useState<NotificationFilter>('all');
  const query = useInfiniteNotifications('admin');
  const markAsRead = useMarkNotificationAsRead();
  const markAllAsRead = useMarkAllNotificationsAsRead();
  const deleteNotification = useDeleteNotification();

  const handleNotificationPress = (notification: Notification) => {
    if (!notification.read) {
      markAsRead.mutate(notification.id, {
        onError: (error: any) => Alert.alert('Could not mark as read', error?.message ?? 'Please try again.'),
      });
    }
  };

  const handleDelete = (notification: Notification) => {
    Alert.alert(
      'Delete notification?',
      `"${notification.title}" will be permanently removed.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => deleteNotification.mutate(notification.id, {
            onError: (error: any) => Alert.alert('Could not delete notification', error?.message ?? 'Please try again.'),
          }),
        },
      ],
    );
  };

  const handleMarkAll = () => {
    markAllAsRead.mutate(undefined, {
      onError: (error: any) => Alert.alert('Could not mark all as read', error?.message ?? 'Please try again.'),
    });
  };

  if (query.isLoading) return <LoadingSpinner fullScreen />;
  if (query.error && !query.data) return <ErrorState message={(query.error as any).message} onRetry={() => { void query.refetch(); }} />;

  const allNotifications = query.data?.pages.flatMap((page) => page.data) || [];
  const firstPage = query.data?.pages[0];
  const unreadCount = firstPage?.unreadCount || 0;
  const errorCount = allNotifications.filter((notification) => notification.type === 'ERROR').length;
  const notifications = allNotifications.filter((notification) => {
    if (filter === 'unread') return !notification.read;
    if (filter === 'errors') return notification.type === 'ERROR';
    return true;
  });

  const loadMore = () => {
    if (query.hasNextPage && !query.isFetchingNextPage) {
      void query.fetchNextPage();
    }
  };

  const emptyCopy = filter === 'unread'
    ? { title: 'No Unread Notifications', description: 'You are caught up on the notifications loaded so far.' }
    : filter === 'errors'
      ? { title: 'No Error Notifications', description: 'No errors were found in the notifications loaded so far.' }
      : { title: 'No Notifications', description: 'Workflow updates and system alerts will appear here.' };

  const renderFilterChip = (option: { value: NotificationFilter; label: string }, count?: number) => {
    const selected = filter === option.value;
    return (
      <TouchableOpacity
        key={option.value}
        accessibilityRole="button"
        accessibilityLabel={`${option.label} notifications${typeof count === 'number' ? `, ${count}` : ''}`}
        accessibilityState={{ selected }}
        onPress={() => setFilter(option.value)}
        style={[
          styles.filterChip,
          {
            backgroundColor: selected ? `${colors.accent}1A` : colors.panel,
            borderColor: selected ? `${colors.accent}60` : colors.border,
          },
        ]}
      >
        <Text style={[styles.filterChipText, { color: selected ? colors.accent : colors.textPrimary }]}>
          {option.label}{typeof count === 'number' ? ` ${count}` : ''}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <FlatList
        data={notifications}
        renderItem={({ item }) => (
          <NotificationCard
            notification={item}
            onPress={!item.read ? () => handleNotificationPress(item) : undefined}
            onDelete={() => handleDelete(item)}
            deleting={deleteNotification.isPending && deleteNotification.variables === item.id}
          />
        )}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.headerBlock}>
            <AppTopBar section="Notifications" showBack hideNotifications />
            <View style={styles.metricRow}>
              <Card style={StyleSheet.flatten([styles.metricCard, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }])}>
                <Text style={[styles.metricValue, { color: colors.textPrimary }]}>{firstPage?.total || 0}</Text>
                <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Total</Text>
              </Card>
              <Card style={StyleSheet.flatten([styles.metricCard, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }])}>
                <Text style={[styles.metricValue, { color: colors.textPrimary }]}>{unreadCount}</Text>
                <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Unread</Text>
              </Card>
              <Card style={StyleSheet.flatten([styles.metricCard, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }])}>
                <Text style={[styles.metricValue, { color: colors.textPrimary }]}>{errorCount}</Text>
                <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Errors</Text>
              </Card>
            </View>

            {unreadCount > 0 ? (
              <Button
                title={markAllAsRead.isPending ? 'Marking all…' : `Mark all as read (${unreadCount})`}
                variant="secondary"
                onPress={handleMarkAll}
                disabled={markAllAsRead.isPending}
                style={styles.markAllButton}
              />
            ) : null}

            <View style={styles.filterRow}>
              {renderFilterChip(FILTER_OPTIONS[0], firstPage?.total)}
              {renderFilterChip(FILTER_OPTIONS[1], unreadCount)}
              {renderFilterChip(FILTER_OPTIONS[2], errorCount)}
            </View>
          </View>
        }
        ListEmptyComponent={<EmptyState icon="notifications" title={emptyCopy.title} description={emptyCopy.description} />}
        ListFooterComponent={
          allNotifications.length > 0 ? (
            <ListPaginationFooter
              loadedCount={allNotifications.length}
              totalCount={firstPage?.total || 0}
              hasNextPage={query.hasNextPage}
              isFetchingNextPage={query.isFetchingNextPage}
              onLoadMore={loadMore}
            />
          ) : null
        }
        onEndReached={notifications.length > 0 ? loadMore : undefined}
        onEndReachedThreshold={0.5}
        onRefresh={() => { void query.refetch(); }}
        refreshing={query.isRefetching && !query.isFetchingNextPage}
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  list: { padding: Spacing.base },
  headerBlock: { marginBottom: Spacing.sm },
  metricRow: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.sm },
  metricCard: { flex: 1, paddingVertical: Spacing.base, borderWidth: 1 },
  metricValue: { fontSize: Typography.fontSize.lg, fontWeight: Typography.fontWeight.semibold, textAlign: 'center' },
  metricLabel: { fontSize: Typography.fontSize.xs, textAlign: 'center', marginTop: Spacing.xs, textTransform: 'uppercase', letterSpacing: 0.8 },
  markAllButton: { marginBottom: Spacing.sm },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginBottom: Spacing.sm },
  filterChip: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: Spacing.md,
  },
  filterChipText: { fontSize: Typography.fontSize.sm, fontWeight: Typography.fontWeight.semibold },
});

export default NotificationsScreen;
