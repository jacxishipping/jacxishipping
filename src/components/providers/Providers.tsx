'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { useEffect, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { I18nextProvider } from 'react-i18next';
import { SiteBrandingProvider } from './SiteBrandingProvider';

import { Toaster } from 'sonner';
import { CommandPaletteProvider } from './CommandPaletteProvider';
import i18n, { LANGUAGE_STORAGE_KEY } from '@/lib/i18n';

import { JXThemeProvider } from '@/components/design-system/JxCompat';

export function Providers({ children }: { children: React.ReactNode }) {
  // Restore the saved language after hydration so SSR markup (en/ltr) stays stable.
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (saved && saved !== i18n.language) {
        void i18n.changeLanguage(saved);
      }
    } catch {
      // Storage unavailable; keep the default language.
    }
  }, []);

  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000, // 1 minute
            gcTime: 10 * 60 * 1000, // 10 minutes
            retry: (failureCount) => {
              if (failureCount < 3) {
                return true;
              }
              return false;
            },
          },
        },
      })
  );

  return (
    <MotionConfig reducedMotion="user">
      <JXThemeProvider defaultMode="light" storageKey="jacxi-theme-mode">
        <SiteBrandingProvider>
            <I18nextProvider i18n={i18n}>
              <QueryClientProvider client={queryClient}>
                <CommandPaletteProvider>
                  {children}
                  <Toaster 
                    position="top-right"
                    expand={false}
                    richColors
                    closeButton
                    theme="light"
                    toastOptions={{
                      style: {
                        background: 'var(--panel)',
                        color: 'var(--text-primary)',
                        border: '1px solid var(--border)',
                      },
                      className: 'toast-custom',
                    }}
                  />
                  {/* React Query Devtools — opt-in only (NEXT_PUBLIC_QUERY_DEVTOOLS=true).
                      Its floating button sits bottom-right over the mobile bottom nav and
                      over dashboard content (e.g. the Priority Work cards), so it must
                      not render in normal dev/prod runs. Enable it only while actively
                      debugging queries. */}
                  {process.env.NEXT_PUBLIC_QUERY_DEVTOOLS === 'true' ? (
                    <ReactQueryDevtools initialIsOpen={false} />
                  ) : null}
                </CommandPaletteProvider>
              </QueryClientProvider>
            </I18nextProvider>
          </SiteBrandingProvider>
      </JXThemeProvider>
    </MotionConfig>
  );
}