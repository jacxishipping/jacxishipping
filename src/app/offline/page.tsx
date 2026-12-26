'use client';

import Link from 'next/link';
import { RefreshCcw, WifiOff } from 'lucide-react';
import LandingAtmosphere from '@/components/landing/LandingAtmosphere';
import SpotlightCard from '@/components/landing/SpotlightCard';

export default function OfflinePage() {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[var(--background)] px-6 py-12 text-[var(--text-primary)]">
      <LandingAtmosphere position="bottom-center" />

      <SpotlightCard className="relative z-10 w-full max-w-lg rounded-3xl border border-[var(--border)] bg-[var(--panel)]/85 p-8 text-center backdrop-blur-md sm:p-10">
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--background)] text-[var(--accent-gold-text)]">
          <WifiOff className="h-7 w-7" aria-hidden="true" />
        </div>

        <p className="inline-flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--accent-gold-text)]">
          <span className="h-px w-5 bg-[var(--accent-gold)]" aria-hidden="true" />
          <span>Connection lost</span>
          <span className="h-px w-5 bg-[var(--accent-gold)]" aria-hidden="true" />
        </p>

        <h1 className="mt-3 text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
          You are offline
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
          We cannot reach the network right now. Retry once your connection is back.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="btn-gold-sheen inline-flex h-11 items-center gap-2 rounded-full bg-[var(--accent-gold)] px-6 text-sm font-semibold text-[var(--accent-gold-foreground)]"
          >
            <RefreshCcw className="h-4 w-4" aria-hidden="true" />
            <span>Retry</span>
          </button>

          <Link
            href="/"
            className="inline-flex h-11 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--background)] px-6 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:border-[rgba(var(--accent-gold-rgb),0.5)]"
          >
            Go Home
          </Link>
        </div>
      </SpotlightCard>
    </main>
  );
}
