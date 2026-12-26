'use client';

import Link from 'next/link';
import { ArrowRight, Car, Container, FileCheck, Plane, Search, Truck } from 'lucide-react';
import LandingAtmosphere from '@/components/landing/LandingAtmosphere';
import Reveal from '@/components/landing/Reveal';
import SectionHeading from '@/components/landing/SectionHeading';
import SpotlightCard from '@/components/landing/SpotlightCard';

const services = [
  {
    number: '01',
    icon: Container,
    title: 'Ocean Freight',
    badge: 'Most popular',
    description:
      'Cost-effective container and RoRo shipping from USA and Canada export ports via Mersin or the UAE, coordinated through to Afghanistan.',
  },
  {
    number: '02',
    icon: Truck,
    title: 'Inland Transport',
    badge: '34 provinces',
    description:
      'Pickup from auctions and dealerships across North America, plus controlled ground transit from border entry into every Afghan province.',
  },
  {
    number: '03',
    icon: FileCheck,
    title: 'Customs Clearance',
    badge: 'Included',
    description:
      'Export title verification, bill of lading preparation, border brokerage through Islam Qala and Herat, and import release coordination.',
  },
  {
    number: '04',
    icon: Car,
    title: 'Vehicle Shipping Consulting',
    badge: 'Guided',
    description:
      'Practical guidance on corridor selection, documentation readiness, vehicle condition intake, and seasonal sailing schedules.',
  },
  {
    number: '05',
    icon: Plane,
    title: 'Expedited Air Cargo',
    badge: 'Time-critical',
    description:
      'Priority air logistics for urgent vehicle parts, documents, and high-priority shipments requiring the shortest transit window.',
  },
  {
    number: '06',
    icon: Search,
    title: 'Milestone Tracking',
    badge: 'Portal & public',
    description:
      'Clear milestone visibility from origin inspection and port loading through ocean sailing, customs entry, and provincial handover.',
  },
] as const;

export default function ServicesCapabilitiesSection() {
  return (
    <section className="relative overflow-hidden border-b border-[var(--border)] bg-[var(--background)] py-20 sm:py-24">
      <LandingAtmosphere position="top-start" />

      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <SectionHeading
            eyebrow="Capabilities"
            title="End-to-end logistics, simplified."
            description="Every stage from auction yard pickup to provincial delivery is managed under one roof with transparent lane quotes."
          />
        </Reveal>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((service, index) => {
            const Icon = service.icon;
            return (
              <Reveal key={service.title} delay={(index % 3) * 80} className="h-full">
                <SpotlightCard className="card-interactive group flex h-full flex-col rounded-3xl border border-[var(--border)] bg-[var(--panel)]/85 p-6 backdrop-blur-md sm:p-7">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--background)] text-[var(--accent-gold-text)] transition-all duration-300 group-hover:scale-110 group-hover:-rotate-3 group-hover:border-[rgba(var(--accent-gold-rgb),0.5)]">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <span className="rounded-full border border-[rgba(var(--accent-gold-rgb),0.35)] bg-[rgba(var(--accent-gold-rgb),0.1)] px-3 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-gold-text)]">
                      {service.badge}
                    </span>
                  </div>

                  <div className="mt-6 flex items-baseline gap-2.5">
                    <span className="font-mono text-[11px] font-semibold tracking-[0.18em] text-[var(--accent-gold-text)]">
                      {service.number}
                    </span>
                    <h3 className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                      {service.title}
                    </h3>
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
                    {service.description}
                  </p>

                  <div className="mt-auto pt-6">
                    <Link
                      href="/#quote"
                      className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--text-primary)] transition-colors hover:text-[var(--accent-gold-text)]"
                    >
                      <span>Get a quote</span>
                      <ArrowRight
                        className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
                        aria-hidden="true"
                      />
                    </Link>
                  </div>
                </SpotlightCard>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
