import React from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../hooks/useAuth';
import { useShipments } from '../../hooks/useShipments';
import { Card } from '../../components/ui/Card';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { ErrorState } from '../../components/shared/ErrorState';
import { EmptyState } from '../../components/shared/EmptyState';
import { AppIcon } from '../../components/shared/AppIcon';
import { AppTopBar } from '../../components/shared/AppTopBar';
import { ShipmentCard } from '../../components/shared/ShipmentCard';
import { useAppTheme } from '../../hooks/useAppTheme';
import { Typography } from '../../constants/typography';
import { Spacing } from '../../constants/spacing';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CustomerStackParamList } from '../../navigation/CustomerNavigator';

type NavigationProp = NativeStackNavigationProp<CustomerStackParamList>;

const DashboardScreen: React.FC = () => {
  const { colors } = useAppTheme();
  const { user } = useAuth();
  const navigation = useNavigation<NavigationProp>();
  
  const { data: shipmentsData, isLoading, error, refetch, isRefetching } = useShipments(
    { status: ['ON_HAND', 'IN_TRANSIT', 'IN_TRANSIT_TO_DESTINATION', 'AT_PORT'] },
    { pageSize: 5 }
  );

  const openTab = (screen: 'Shipments' | 'Tracking' | 'Invoices') => {
    navigation.navigate('Home', { screen });
  };

  const shipments = shipmentsData?.data || [];
  const activeCount = shipmentsData?.total || 0;
  const atPortCount = shipments.filter((shipment) => shipment.status === 'AT_PORT').length;
  const inTransitCount = shipments.filter((shipment) =>
    ['IN_TRANSIT', 'IN_TRANSIT_TO_DESTINATION', 'AT_PORT'].includes(shipment.status)
  ).length;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.topBarWrap}>
        <AppTopBar section="Dashboard" detail="Your shipments, invoices, and next actions" />
      </View>
      {isLoading ? (
        <LoadingSpinner fullScreen />
      ) : error ? (
        <ErrorState message={(error as any).message} onRetry={refetch} />
      ) : (
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.accent} />
        }
      >
        <View style={styles.header}>
          <View>
            <Text style={[styles.greeting, { color: colors.textSecondary }]}>Welcome back,</Text>
            <Text style={[styles.name, { color: colors.textPrimary }]}>{user?.name}</Text>
          </View>
        </View>

        <Card style={styles.statsCard}>
          <Text style={[styles.statsLabel, { color: colors.textSecondary }]}>Active Shipments</Text>
          <Text style={[styles.statsValue, { color: colors.accentText }]}>{activeCount}</Text>
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={[styles.statValue, { color: colors.textPrimary }]}>{inTransitCount}</Text>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>In transit now</Text>
            </View>
            <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
            <View style={styles.statItem}>
              <Text style={[styles.statValue, { color: colors.textPrimary }]}>{atPortCount}</Text>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>At port</Text>
            </View>
          </View>
        </Card>

        <View style={styles.quickActions}>
          <TouchableOpacity
            style={[styles.actionButton, { backgroundColor: colors.panel, borderColor: colors.border }]}
            onPress={() => openTab('Tracking')}
            accessibilityRole="button"
            accessibilityLabel="Track shipment"
          >
            <View style={styles.actionIcon}>
              <AppIcon name="tracking" size={28} color={colors.accent} />
            </View>
            <Text style={[styles.actionLabel, { color: colors.textPrimary }]}>Track</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionButton, { backgroundColor: colors.panel, borderColor: colors.border }]}
            onPress={() => openTab('Invoices')}
            accessibilityRole="button"
            accessibilityLabel="Open invoices"
          >
            <View style={styles.actionIcon}>
              <AppIcon name="invoices" size={28} color={colors.accent} />
            </View>
            <Text style={[styles.actionLabel, { color: colors.textPrimary }]}>Invoices</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionButton, { backgroundColor: colors.panel, borderColor: colors.border }]}
            onPress={() => navigation.navigate('Containers')}
            accessibilityRole="button"
            accessibilityLabel="Open containers"
          >
            <View style={styles.actionIcon}>
              <AppIcon name="containers" size={28} color={colors.accent} />
            </View>
            <Text style={[styles.actionLabel, { color: colors.textPrimary }]}>Containers</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionButton, { backgroundColor: colors.panel, borderColor: colors.border }]}
            onPress={() => navigation.navigate('Documents')}
            accessibilityRole="button"
            accessibilityLabel="Open documents"
          >
            <View style={styles.actionIcon}>
              <AppIcon name="documents" size={28} color={colors.accent} />
            </View>
            <Text style={[styles.actionLabel, { color: colors.textPrimary }]}>Documents</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Recent Shipments</Text>
            <TouchableOpacity
              onPress={() => openTab('Shipments')}
              accessibilityRole="button"
              accessibilityLabel="View all shipments"
              hitSlop={4}
              style={styles.sectionLinkButton}
            >
              <Text style={[styles.sectionLink, { color: colors.accentText }]}>View All</Text>
            </TouchableOpacity>
          </View>

          {shipments.length === 0 ? (
            <EmptyState
              icon="shipments"
              title="No Active Shipments"
              description="Your active shipments will appear here"
            />
          ) : (
            shipments.map((shipment) => (
              <ShipmentCard
                key={shipment.id}
                shipment={shipment}
                onPress={() => navigation.navigate('ShipmentDetail', { id: shipment.id })}
              />
            ))
          )}
        </View>
      </ScrollView>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.base,
  },
  topBarWrap: {
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.base,
  },
  header: {
    marginBottom: Spacing.xl,
  },
  greeting: {
    fontSize: Typography.fontSize.base,
    marginBottom: Spacing.xs,
  },
  name: {
    fontSize: Typography.fontSize['2xl'],
    fontWeight: Typography.fontWeight.bold,
  },
  statsCard: {
    marginBottom: Spacing.base,
    alignItems: 'center',
    padding: Spacing.xl,
  },
  statsLabel: {
    fontSize: Typography.fontSize.base,
    marginBottom: Spacing.sm,
  },
  statsValue: {
    fontSize: Typography.fontSize['5xl'],
    fontWeight: Typography.fontWeight.bold,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.base,
    width: '100%',
  },
  statItem: { flex: 1, alignItems: 'center' },
  statDivider: { width: 1, alignSelf: 'stretch', marginHorizontal: Spacing.base },
  statValue: { fontSize: Typography.fontSize.xl, fontWeight: Typography.fontWeight.bold },
  statLabel: { fontSize: Typography.fontSize.xs, marginTop: Spacing.xs },
  quickActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  actionButton: {
    width: '48%',
    alignItems: 'center',
    padding: Spacing.base,
    borderRadius: 16,
    borderWidth: 1,
  },
  actionIcon: {
    marginBottom: Spacing.sm,
  },
  actionLabel: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.medium,
  },
  section: {
    marginBottom: Spacing.xl,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.base,
  },
  sectionTitle: {
    fontSize: Typography.fontSize.xl,
    fontWeight: Typography.fontWeight.bold,
  },
  sectionLink: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.medium,
  },
  sectionLinkButton: {
    minHeight: 44,
    justifyContent: 'center',
  },
});

export default DashboardScreen;
