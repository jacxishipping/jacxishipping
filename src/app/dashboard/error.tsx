'use client';

import { useEffect } from 'react';
import { Button } from '@/components/design-system';
import { recoverFromChunkError } from '@/lib/chunk-recovery';

/**
 * Dashboard-section error boundary. Keeps the failing section isolated so the
 * rest of the dashboard shell (sidebar/header) stays usable.
 */
export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Stale deploy: the document references chunks that no longer exist.
    // Reload once to pick up the current build before showing an error.
    if (recoverFromChunkError(error)) return;
    console.error('Dashboard section error:', error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-6 py-16 text-center">
      <div className="max-w-md space-y-4">
        <h2 className="text-xl font-semibold text-[var(--text-primary)]">
          This section couldn’t load
        </h2>
        <p className="text-sm text-[var(--text-secondary)]">
          Something went wrong rendering this page. Try again, or return to your
          dashboard.
        </p>
        {error.digest && (
          <p className="text-xs text-[var(--text-secondary)]">
            Reference: <code className="font-mono">{error.digest}</code>
          </p>
        )}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Button type="button" variant="primary" onClick={reset}>
            Try again
          </Button>
          <Button href="/dashboard" variant="outline">
            Back to dashboard
          </Button>
        </div>
      </div>
    </div>
  );
}
