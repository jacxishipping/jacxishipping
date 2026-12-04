'use client';

import { useEffect } from 'react';
import Link from 'next/link';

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
          <button
            type="button"
            onClick={reset}
            className="rounded-lg bg-[var(--accent-gold)] px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
          >
            Try again
          </button>
          <Link
            href="/dashboard"
            className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--accent-gold)]"
          >
            Back to dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
