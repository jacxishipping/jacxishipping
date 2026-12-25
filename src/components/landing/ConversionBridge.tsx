import Link from 'next/link';
import { ArrowRight, MapPin } from 'lucide-react';

export default function ConversionBridge() {
  return (
    <section className="border-b border-[var(--border)] bg-[var(--panel)]" aria-label="Shipment actions">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <p className="hidden text-sm text-[var(--text-secondary)] sm:block">
          Compare a corridor or track an active shipment.
        </p>
        <div className="grid w-full grid-cols-2 gap-2 sm:w-auto">
          <Link
            href="/#calculator"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[var(--text-primary)] px-4 text-sm font-semibold text-[var(--panel)]"
          >
            Get an estimate
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href="/tracking"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[var(--border)] px-4 text-sm font-semibold text-[var(--text-primary)]"
          >
            <MapPin className="h-4 w-4" aria-hidden="true" />
            Track shipment
          </Link>
        </div>
      </div>
    </section>
  );
}
