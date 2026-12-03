import { Quote } from 'lucide-react';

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

function initials(name: string) {
  return name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export default function TestimonialsSection() {
  return (
    <section className="bg-[#F9FAFB] py-24 sm:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#6B5C17]">
            Client feedback
          </p>
          <h2 className="mt-3 text-balance text-3xl font-semibold tracking-[-0.025em] text-[#1C1C1E] sm:text-4xl">
            Trusted by families and fleet importers.
          </h2>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {testimonials.map((item) => (
            <article
              key={item.name}
              className="flex flex-col justify-between rounded-xl border border-[#E5E7EB] bg-white p-6 transition-colors hover:border-[#D4AF37]/50 sm:p-7"
            >
              <Quote className="h-5 w-5 text-[#D4AF37]" aria-hidden="true" />

              <p className="mt-4 text-sm leading-relaxed text-[#1C1C1E] sm:text-base">
                &ldquo;{item.quote}&rdquo;
              </p>

              <div className="mt-6 flex items-center gap-3 border-t border-[#E5E7EB] pt-4">
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F9FAFB] text-xs font-semibold text-[#6B5C17]"
                  aria-hidden="true"
                >
                  {initials(item.name)}
                </span>
                <div>
                  <p className="text-sm font-semibold text-[#1C1C1E]">{item.name}</p>
                  <p className="text-xs text-[#5F6368]">{item.role}</p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
