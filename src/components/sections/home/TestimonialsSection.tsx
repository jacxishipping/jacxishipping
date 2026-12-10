import SectionDecor from '@/components/landing/SectionDecor';

const testimonials = [
  {
    quote:
      'JACXI handled my Toyota Land Cruiser with complete professionalism. It arrived in Herat in great condition, and customs clearance was straightforward from start to finish.',
    name: 'Ahmed R.',
    role: 'Herat, Afghanistan',
  },
  {
    quote:
      'I was cautious about shipping a car internationally, but the team kept me updated at every milestone. Transparent, responsive, and dependable.',
    name: 'Khalid M.',
    role: 'Kabul, Afghanistan',
  },
  {
    quote:
      'Best pricing I found for USA to Afghanistan vehicle shipping. Honest communication, careful handling, and clear portal tracking throughout.',
    name: 'Farida N.',
    role: 'Kandahar, Afghanistan',
  },
  {
    quote:
      'They coordinated our multi-vehicle shipment from pickup to handover without surprises. The corridor visibility made a real difference for our planning.',
    name: 'Sarah Jenkins',
    role: 'Fleet client',
  },
];

export default function TestimonialsSection() {
  return (
    <section className="relative overflow-hidden border-t border-[var(--border)] bg-[var(--background)] py-20 sm:py-24">
      <SectionDecor variant="rings" className="-right-8 top-4 h-64 w-64 opacity-35" />
      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--accent-gold-text)]">
            Client feedback
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-[-0.025em] text-[var(--text-primary)] sm:text-4xl">
            Trusted by families and fleet importers.
          </h2>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {testimonials.map((item) => (
            <article
              key={item.name}
              className="flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--panel)] p-6 sm:p-7"
            >
              <p className="text-sm leading-relaxed text-[var(--text-primary)] sm:text-base">
                &ldquo;{item.quote}&rdquo;
              </p>

              <div className="mt-6 flex items-center justify-between border-t border-[var(--border)] pt-4">
                <p className="text-sm font-semibold text-[var(--text-primary)]">{item.name}</p>
                <p className="text-xs text-[var(--text-secondary)]">{item.role}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
