import SectionDecor from '@/components/landing/SectionDecor';

const proofPoints = [
  {
    title: 'Milestone documentation',
    description: 'Pickup, loading, vessel, customs and handover milestones are recorded in the shipment workflow.',
  },
  {
    title: 'Itemized dispatch quotes',
    description: 'Lane requests are reviewed by dispatch before a firm quote is issued.',
  },
  {
    title: 'Public tracking lookup',
    description: 'Active shipments can be checked without an account through the public tracking page.',
  },
  {
    title: 'Direct origin and destination support',
    description: 'Pickup coverage is coordinated across the USA and Canada for delivery across Afghanistan.',
  },
];

export default function TestimonialsSection() {
  return (
    <section className="relative overflow-hidden border-t border-[var(--border)] bg-[var(--background)] py-20 sm:py-24">
      <SectionDecor variant="rings" className="-right-8 top-4 h-64 w-64 opacity-35" />
      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--accent-gold-text)]">
            Shipment proof
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-[-0.025em] text-[var(--text-primary)] sm:text-4xl">
            Clear documentation from pickup to handover.
          </h2>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {proofPoints.map((item) => (
            <article
              key={item.title}
              className="flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--panel)] p-6 sm:p-7"
            >
              <h3 className="text-sm font-semibold text-[var(--text-primary)] sm:text-base">{item.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">{item.description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
