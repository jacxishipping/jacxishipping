import 'react-native-gesture-handler';
import 'react-native-reanimated';
import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuth } from './src/hooks/useAuth';
import { ThemePreferenceProvider, useThemePreference } from './src/contexts/ThemePreferenceContext';
import { RootNavigator } from './src/navigation';
import { ErrorBoundary } from './src/components/shared/ErrorBoundary';
import { initConnectivity, flushQueue } from './src/utils/offline';
import { OfflineBanner } from './src/components/shared/OfflineBanner';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      staleTime: 1000 * 60 * 5, // 5 minutes
      refetchOnWindowFocus: false,
    },
  },
});

function AppContent() {
  const { loadSession } = useAuth();
  const { colorScheme } = useThemePreference();

  useEffect(() => {
    void loadSession();
    // Start connectivity tracking and drain any mutations queued while offline.
    initConnectivity();
    void flushQueue();
  }, [loadSession]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
        <ErrorBoundary>
          <OfflineBanner />
          <RootNavigator />
        </ErrorBoundary>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

export default function App() {
  return (
    <ThemePreferenceProvider>
      <AppContent />
    </ThemePreferenceProvider>
  );
}
