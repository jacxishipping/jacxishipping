'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import HumanVerification from '@/components/ui/HumanVerification';
import SectionDecor from '@/components/landing/SectionDecor';
import {
  quoteSchema,
  validateQuoteStep,
  type QuoteFormData,
} from '@/lib/quote-form-schema';
import { trackEvent } from '@/lib/analytics';

export interface QuotePrefillDetail {
  pickupLocation?: string;
  destinationProvince?: string;
  vehicleClass?: string;
}

const inputBaseClass =
  'w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3.5 py-2.5 text-base text-[var(--text-primary)] outline-none transition-colors placeholder:text-[var(--text-secondary)]/65 focus:border-[var(--text-primary)] focus:bg-[var(--panel)] focus:ring-2 focus:ring-[#D4AF37]/25';
const labelBaseClass = 'mb-1.5 block text-xs font-medium text-[var(--text-primary)]';

export default function QuoteFormSection() {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [captchaKey, setCaptchaKey] = useState(0);

  const {
    register,
    handleSubmit,
    setValue,
    getValues,
    trigger,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<QuoteFormData>({
    resolver: zodResolver(quoteSchema),
  });

  useEffect(() => {
    const handlePrefill = (event: Event) => {
      const detail = (event as CustomEvent<QuotePrefillDetail>).detail;
      if (!detail) return;
      setSubmitted(false);
      if (detail.pickupLocation) setValue('pickupLocation', detail.pickupLocation, { shouldValidate: true });
      if (detail.destinationProvince) setValue('destinationProvince', detail.destinationProvince, { shouldValidate: true });
      if (detail.vehicleClass) setValue('additionalNotes', `Vehicle class: ${detail.vehicleClass}`, { shouldDirty: true });
    };
    window.addEventListener('jacxi:prefill-quote', handlePrefill);
    return () => window.removeEventListener('jacxi:prefill-quote', handlePrefill);
  }, [setValue]);

  const nextStep = async () => {
    if (step === 1) {
      const valid = await trigger(['vehicleYear', 'vehicleMake', 'vehicleModel']);
      if (valid) {
        trackEvent('quote_form_step', { step: 2 });
        setStep(2);
      }
      return;
    }
    if (step === 2) {
      const valid = await trigger(['pickupLocation', 'destinationProvince']);
      if (valid) {
        trackEvent('quote_form_step', { step: 3 });
        setStep(3);
      }
    }
  };

  const onSubmit = async (data: QuoteFormData) => {
    const stepResult = validateQuoteStep(3, quoteSchema, getValues());
    if (!stepResult.success) return;
    try {
      setSubmitError('');
      trackEvent('quote_form_submit', { destinationProvince: data.destinationProvince });
      const response = await fetch('/api/quotes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: data.fullName,
          email: data.email,
          phone: data.phone,
          website: data.website || '',
          turnstileToken,
          message: [
            'Vehicle quote request',
            `Vehicle: ${data.vehicleYear} ${data.vehicleMake} ${data.vehicleModel}`,
            `Origin: ${data.pickupLocation}`,
            `Destination: ${data.destinationProvince}`,
            data.additionalNotes ? `Notes: ${data.additionalNotes}` : '',
          ].filter(Boolean).join('\n'),
        }),
      });
      if (!response.ok) throw new Error('We could not send your request. Please try again.');
      setSubmitted(true);
      reset();
      setStep(1);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'We could not send your request.');
    } finally {
      setTurnstileToken('');
      setCaptchaKey((key) => key + 1);
    }
  };

  return (
    <section id="quote" className="relative overflow-hidden border-t border-[var(--border)] bg-[var(--panel)] py-20 sm:py-24 scroll-mt-16">
      <SectionDecor variant="grid" className="right-0 top-0 h-64 w-64 opacity-30" />
      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:items-start">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--accent-gold-text)]">Request a quote</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-0.025em] text-[var(--text-primary)] sm:text-4xl">Get a firm lane quote.</h2>
            <p className="mt-4 text-base leading-relaxed text-[var(--text-secondary)]">
              Share your vehicle and route in three short steps. Dispatch reviews the lane and replies with firm pricing.
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--panel)] p-5 sm:p-8">
            {submitted ? (
              <div className="py-10 text-center" role="status" aria-live="polite">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--background)] text-[var(--success-dark)]">
                  <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-xl font-semibold text-[var(--text-primary)]">Quote request received.</h3>
                <p className="mx-auto mt-2 max-w-md text-sm text-[var(--text-secondary)]">Dispatch will review your lane and contact you.</p>
                <button type="button" onClick={() => setSubmitted(false)} className="mt-6 inline-flex h-11 items-center justify-center rounded-lg border border-[var(--border)] px-5 text-sm font-medium text-[var(--text-primary)]">
                  Request another quote
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
                <input {...register('website')} type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
                <div className="grid grid-cols-3 gap-2" aria-label={`Step ${step} of 3`}>
                  {[1, 2, 3].map((item) => (
                    <div key={item} className={`h-1 rounded-full ${item <= step ? 'bg-[var(--accent-gold)]' : 'bg-[var(--border)]'}`} />
                  ))}
                </div>

                {step === 1 && (
                  <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-[var(--text-primary)]">1. Vehicle details</h3>
                    <div className="grid gap-4 sm:grid-cols-3">
                      {([
                        ['vehicleYear', 'Vehicle year', '2024', 'numeric'],
                        ['vehicleMake', 'Make', 'Toyota', 'text'],
                        ['vehicleModel', 'Model', 'Land Cruiser', 'text'],
                      ] as const).map(([name, label, placeholder, type]) => (
                        <div key={name}>
                          <label htmlFor={`quote-${name}`} className={labelBaseClass}>{label}</label>
                          <input {...register(name)} id={`quote-${name}`} inputMode={type === 'numeric' ? 'numeric' : undefined} placeholder={placeholder} className={inputBaseClass} />
                          {errors[name] && <p className="mt-1 text-xs text-[var(--error)]">{errors[name]?.message}</p>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-[var(--text-primary)]">2. Origin and destination</h3>
                    <div className="grid gap-4 sm:grid-cols-2">
                      {([
                        ['pickupLocation', 'Origin (City / State)', 'Newark, NJ'],
                        ['destinationProvince', 'Destination province', 'Herat or Kabul'],
                      ] as const).map(([name, label, placeholder]) => (
                        <div key={name}>
                          <label htmlFor={`quote-${name}`} className={labelBaseClass}>{label}</label>
                          <input {...register(name)} id={`quote-${name}`} placeholder={placeholder} className={inputBaseClass} />
                          {errors[name] && <p className="mt-1 text-xs text-[var(--error)]">{errors[name]?.message}</p>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {step === 3 && (
                  <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-[var(--text-primary)]">3. Contact details</h3>
                    <div className="grid gap-4 sm:grid-cols-2">
                      {([
                        ['fullName', 'Full name', 'Your name'],
                        ['email', 'Email address', 'you@example.com'],
                        ['phone', 'Phone or WhatsApp', '+1 (925) 000-0000'],
                      ] as const).map(([name, label, placeholder]) => (
                        <div key={name}>
                          <label htmlFor={`quote-${name}`} className={labelBaseClass}>{label}</label>
                          <input {...register(name)} id={`quote-${name}`} type={name === 'email' ? 'email' : name === 'phone' ? 'tel' : 'text'} placeholder={placeholder} className={inputBaseClass} />
                          {errors[name] && <p className="mt-1 text-xs text-[var(--error)]">{errors[name]?.message}</p>}
                        </div>
                      ))}
                    </div>
                    <div>
                      <label htmlFor="quote-additionalNotes" className={labelBaseClass}>Additional details (optional)</label>
                      <textarea {...register('additionalNotes')} id="quote-additionalNotes" rows={3} placeholder="Auction lot #, VIN, running condition, or timing notes" className={`${inputBaseClass} resize-none`} />
                    </div>
                    <HumanVerification key={captchaKey} onToken={setTurnstileToken} className="flex justify-center" />
                  </div>
                )}

                {submitError && <p className="text-sm text-[var(--error)]" role="alert">{submitError}</p>}
                <div className="flex items-center justify-between gap-3">
                  {step > 1 ? (
                    <button type="button" onClick={() => setStep((step - 1) as 1 | 2)} className="inline-flex h-11 items-center gap-2 rounded-lg border border-[var(--border)] px-4 text-sm font-medium text-[var(--text-primary)]">
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back
                    </button>
                  ) : <span />}
                  {step < 3 ? (
                    <button type="button" onClick={nextStep} className="inline-flex h-11 items-center gap-2 rounded-lg bg-[var(--text-primary)] px-5 text-sm font-medium text-[var(--panel)]">
                      Continue <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  ) : (
                    <button type="submit" disabled={isSubmitting} className="inline-flex h-11 items-center gap-2 rounded-lg bg-[var(--text-primary)] px-5 text-sm font-medium text-[var(--panel)] disabled:opacity-50">
                      {isSubmitting ? 'Sending request…' : 'Request firm quote'}
                      {!isSubmitting && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
