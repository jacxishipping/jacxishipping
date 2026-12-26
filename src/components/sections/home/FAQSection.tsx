'use client';

import { ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import LandingAtmosphere from '@/components/landing/LandingAtmosphere';
import SectionHeading from '@/components/landing/SectionHeading';

const faqs = [
  {
    id: '1',
    questionFallback: 'Which route does JACXI use for Afghanistan vehicle shipping?',
    answerFallback:
      'JACXI coordinates vehicle shipping from across the USA and Canada to Afghanistan using one of two route options: through Mersin, Turkey or through the UAE. Our team handles final customs and delivery inside Afghanistan.',
  },
  {
    id: '2',
    questionFallback: 'Can you deliver outside Herat or Kabul?',
    answerFallback:
      'Yes. Herat is a primary hub, and we coordinate delivery across all 34 Afghan provinces including Kabul, Kandahar, Mazar-i-Sharif, Jalalabad, and Kunduz.',
  },
  {
    id: '3',
    questionFallback: 'What details are needed for an accurate quote?',
    answerFallback:
      'Vehicle year, make, model, pickup location, destination province, title or auction details, and running condition help us confirm the most accurate corridor and price.',
  },
  {
    id: '4',
    questionFallback: 'Does the quote form create a shipment or charge my account?',
    answerFallback:
      'No. Submitting the public quote form only sends an inquiry to our dispatch team so we can price your lane. It does not open a shipment record, create an invoice, or charge your account.',
  },
  {
    id: '5',
    questionFallback: 'Can I track a shipment after it is active?',
    answerFallback:
      'Yes. You can look up any active container on our public tracking page, and registered clients receive milestone updates and documents in the customer portal.',
  },
] as const;

export default function FAQSection() {
  const { t } = useTranslation();

  return (
    <section
      id="faq"
      className="relative overflow-hidden border-b border-[var(--border)] bg-[var(--background)] py-20 sm:py-24 scroll-mt-16"
    >
      <LandingAtmosphere position="top-start" />
      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[0.42fr_0.58fr] lg:items-start">
          <SectionHeading
            eyebrow={t('landing.faq.eyebrow', 'FAQ')}
            title={t('landing.faq.title', 'Common questions.')}
            description={t(
              'landing.faq.description',
              'Clear answers before you ship from North America to Afghanistan.',
            )}
          />

          <div className="divide-y divide-[var(--border)] rounded-3xl border border-[var(--border)] bg-[var(--panel)]/85 px-6 backdrop-blur-md">
            {faqs.map((faq, index) => (
              <details key={faq.id} className="group py-5" open={index === 0}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-start text-base font-medium text-[var(--text-primary)] transition-colors hover:text-[var(--accent-gold-text)]">
                  <span>{t(`landing.faq.items.${faq.id}.q`, faq.questionFallback)}</span>
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--background)] text-[var(--text-secondary)] transition-colors group-open:border-[rgba(var(--accent-gold-rgb),0.45)] group-open:text-[var(--accent-gold-text)]">
                    <ChevronDown
                      className="h-3.5 w-3.5 transition-transform duration-200 group-open:rotate-180"
                      aria-hidden="true"
                    />
                  </span>
                </summary>
                <p className="mt-3 pe-8 text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
                  {t(`landing.faq.items.${faq.id}.a`, faq.answerFallback)}
                </p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
