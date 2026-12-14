import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../../hooks/useAppTheme';
import { Spacing } from '../../constants/spacing';
import { TypographyPresets } from '../../constants/typography';
import {
  getQueuedRequestCount,
  isOnline,
  subscribeConnectivity,
  subscribeQueue,
} from '../../utils/offline';
import { watchOfflineStatus } from '../../utils/offlineStatus';

/**
 * Slim banner shown at the top of the app when the device is offline (or when
 * there are mutations queued for a later sync). Keeps the rest of the app
 * usable with cached data.
 */
export const OfflineBanner: React.FC = () => {
  const { colors } = useAppTheme();
  const [online, setOnline] = useState(isOnline());
  const [queued, setQueued] = useState(0);

  useEffect(
    () =>
      watchOfflineStatus(
        { subscribeConnectivity, subscribeQueue, getQueuedRequestCount },
        { onOnlineChange: setOnline, onQueuedChange: setQueued },
      ),
    [],
  );

  if (online && queued === 0) return null;

  const message = !online
    ? queued > 0
      ? `Offline — ${queued} change${queued === 1 ? '' : 's'} will sync when you reconnect`
      : 'You are offline — showing saved data'
    : `${queued} change${queued === 1 ? '' : 's'} pending sync`;

  return (
    <View
      style={[styles.banner, { backgroundColor: colors.warning }]}
      accessible
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <Text style={[styles.text, { color: '#1C1C1E' }]} numberOfLines={2}>
        {message}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  banner: {
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
    justifyContent: 'center',
  },
  text: {
    ...TypographyPresets.caption,
    fontWeight: '600',
    textAlign: 'center',
  },
});
