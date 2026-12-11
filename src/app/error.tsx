'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { recoverFromChunkError } from '@/lib/chunk-recovery';

/**
 * Root error boundary. Catches render/data errors in the app tree and shows a
 * branded recovery screen instead of Next.js's raw error overlay. Must be a
 * Client Component.
 */
export default function RootError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    if (recoverFromChunkError(error)) return;
    // Surface the error to the console/observability layer without leaking
    // details to the user.
    console.error('Unhandled application error:', error);
  }, [error]);

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-6 py-16 text-center">
      <div className="max-w-md space-y-4">
        <h1 className="text-2xl font-semibold text-[var(--text-primary)]">
          Something went wrong
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          We hit an unexpected error loading this page. You can try again, or head
          back to the dashboard.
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
