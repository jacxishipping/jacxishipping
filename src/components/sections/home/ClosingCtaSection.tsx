import Link from 'next/link';
import { ArrowRight, MessageCircle, Phone } from 'lucide-react';

export default function ClosingCtaSection() {
  return (
    <section className="landing-on-dark bg-[#1C1C1E] text-white">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="grid gap-10 lg:grid-cols-[1.35fr_1fr] lg:items-end lg:gap-16">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#E2C265]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#D4AF37]" aria-hidden="true" />
              Start a shipment
            </p>

            <h2 className="mt-4 max-w-xl text-balance text-3xl font-semibold leading-[1.08] tracking-[-0.025em] sm:text-4xl lg:text-[2.75rem]">
              Ready to move a vehicle to Afghanistan?
            </h2>

            <p className="mt-4 max-w-lg text-base leading-relaxed text-white/70">
              Send your pickup city and destination province. You get a firm corridor price, a
              loading window, and a named coordinator for the shipment.
            </p>
          </div>

          <div>
            <div className="flex flex-col gap-3">
              <Link
                href="/#quote"
                className="group inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-[#D4AF37] px-6 text-sm font-semibold text-[#1C1C1E] transition-colors hover:bg-[#E2C265]"
              >
                <span>Get a free quote</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>

              <Link
                href="/#calculator"
                className="inline-flex h-12 items-center justify-center rounded-lg border border-white/25 px-6 text-sm font-medium text-white transition-colors hover:border-white/50 hover:bg-white/5"
              >
                Estimate shipping rate
              </Link>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-white/65">
              <a
                href="tel:+19252008927"
                className="inline-flex min-h-[32px] items-center gap-2 transition-colors hover:text-white"
              >
                <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                +1 (925) 200-8927
              </a>
              <a
                href="https://wa.me/93704117413"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[32px] items-center gap-2 transition-colors hover:text-white"
              >
                <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                WhatsApp
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
