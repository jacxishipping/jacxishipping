'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, CheckCircle2, Info } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import HumanVerification from '@/components/ui/HumanVerification';
import LandingAtmosphere from '@/components/landing/LandingAtmosphere';
import Reveal from '@/components/landing/Reveal';
import SectionHeading from '@/components/landing/SectionHeading';
import SpotlightCard from '@/components/landing/SpotlightCard';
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
  'w-full rounded-xl border border-[var(--border)] bg-[var(--background)]/90 px-4 py-2.5 text-base text-[var(--text-primary)] outline-none transition-all duration-200 placeholder:text-[var(--text-secondary)]/65 focus:border-[var(--accent-gold)] focus:bg-[var(--panel)] focus:shadow-[0_0_0_3px_rgba(var(--accent-gold-rgb),0.16)]';
const labelBaseClass =
  'mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-secondary)]';

export default function QuoteFormSection() {
  const { t } = useTranslation();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [prefillSummary, setPrefillSummary] = useState<string | null>(null);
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
      if (detail.pickupLocation) {
        setValue('pickupLocation', detail.pickupLocation, { shouldValidate: true });
      }
      if (detail.destinationProvince) {
        setValue('destinationProvince', detail.destinationProvince, { shouldValidate: true });
      }
      if (detail.vehicleClass) {
        const existingNotes = (getValues('additionalNotes') ?? '').trim();
        const classLine = `Vehicle class: ${detail.vehicleClass}`;
        const updatedNotes = existingNotes
          ? /^Vehicle class:.*$/m.test(existingNotes)
            ? existingNotes.replace(/^Vehicle class:.*$/m, classLine)
            : `${classLine}\n${existingNotes}`
          : classLine;
        setValue('additionalNotes', updatedNotes, { shouldDirty: true });
      }

      const summaryParts = [
        detail.pickupLocation && detail.destinationProvince
          ? `${detail.pickupLocation} → ${detail.destinationProvince}`
          : detail.destinationProvince || detail.pickupLocation,
        detail.vehicleClass,
      ].filter(Boolean);
      setPrefillSummary(summaryParts.length > 0 ? summaryParts.join(' · ') : null);
    };
    window.addEventListener('jacxi:prefill-quote', handlePrefill);
    return () => window.removeEventListener('jacxi:prefill-quote', handlePrefill);
  }, [getValues, setValue]);

  const nextStep = async () => {
    if (step === 1) {
      const valid = await trigger(['vehicleYear', 'vehicleMake', 'vehicleModel']);
      if (valid) {
        trackEvent('quote_form_step', { step: 2 });
        setDirection(1);
        setStep(2);
      }
      return;
    }
    if (step === 2) {
      const valid = await trigger(['pickupLocation', 'destinationProvince']);
      if (valid) {
        trackEvent('quote_form_step', { step: 3 });
        setDirection(1);
        setStep(3);
      }
    }
  };

  const prevStep = () => {
    setDirection(-1);
    setStep((step - 1) as 1 | 2);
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
      setPrefillSummary(null);
      reset();
      setStep(1);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'We could not send your request.');
    } finally {
      setTurnstileToken('');
      setCaptchaKey((key) => key + 1);
    }
  };

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    if (step < 3) {
      event.preventDefault();
      void nextStep();
      return;
    }
    void handleSubmit(onSubmit)(event);
  };

  return (
    <section
      id="quote"
      className="relative overflow-hidden border-b border-[var(--border)] bg-[var(--background)] py-20 sm:py-24 scroll-mt-16"
    >
      <LandingAtmosphere position="top-end" />
      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:items-start">
          <Reveal>
            <SectionHeading
              eyebrow={t('landing.quoteForm.eyebrow', 'Request a quote')}
              title={t('landing.quoteForm.title', 'Get a firm lane quote.')}
              description={t(
                'landing.quoteForm.description',
                'Share your vehicle and route in three short steps. Dispatch reviews the lane and replies with firm pricing.',
              )}
            />
          </Reveal>

          <Reveal delay={100}>
          <SpotlightCard className="rounded-3xl border border-[rgba(var(--accent-gold-rgb),0.3)] bg-[var(--panel)]/85 p-6 backdrop-blur-md sm:p-8">
            <AnimatePresence mode="wait" initial={false}>
              {submitted ? (
                <motion.div
                  key="submitted"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                  className="py-10 text-center"
                  role="status"
                  aria-live="polite"
                >
                  <motion.div
                    initial={{ scale: 0.6, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 22 }}
                    className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[rgba(var(--accent-gold-rgb),0.4)] bg-[var(--background)] text-[var(--success-dark)]"
                  >
                    <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                  </motion.div>
                  <h3 className="mt-4 text-xl font-semibold text-[var(--text-primary)]">
                    {t('landing.quoteForm.receivedTitle', 'Quote request received.')}
                  </h3>
                  <p className="mx-auto mt-2 max-w-md text-sm text-[var(--text-secondary)]">
                    {t('landing.quoteForm.receivedBody', 'Dispatch will review your lane and contact you.')}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubmitted(false)}
                    className="mt-6 inline-flex h-11 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--background)] px-6 text-sm font-semibold text-[var(--text-primary)] transition-all hover:border-[rgba(var(--accent-gold-rgb),0.5)] active:scale-95"
                  >
                    {t('landing.quoteForm.requestAnother', 'Request another quote')}
                  </button>
                </motion.div>
              ) : (
                <motion.form
                  key="form"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onSubmit={handleFormSubmit}
                  noValidate
                  className="space-y-6"
                >
                  <input {...register('website')} type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />

                  {/* Hero-matched spring pill step indicator */}
                  <div
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--background)]/85 p-1"
                    aria-label={`Step ${step} of 3`}
                  >
                    {([1, 2, 3] as const).map((item) => (
                      <span
                        key={item}
                        className={`relative inline-flex h-7 items-center gap-1.5 rounded-full px-3 font-mono text-[11px] font-semibold transition-colors ${
                          item === step
                            ? 'text-[var(--panel)]'
                            : item < step
                              ? 'text-[var(--accent-gold-text)]'
                              : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {item === step && (
                          <motion.span
                            layoutId="quote-step-pill"
                            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                            className="absolute inset-0 rounded-full bg-[var(--text-primary)]"
                            aria-hidden="true"
                          />
                        )}
                        <span className="relative z-10">0{item}</span>
                      </span>
                    ))}
                  </div>

                  <AnimatePresence>
                    {prefillSummary && (
                      <motion.div
                        key={prefillSummary}
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                        role="status"
                        className="flex items-start gap-2.5 rounded-2xl border border-[rgba(var(--accent-gold-rgb),0.4)] bg-[rgba(var(--accent-gold-rgb),0.08)] px-4 py-2.5 text-xs font-medium text-[var(--text-primary)]"
                      >
                        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-gold-text)]" aria-hidden="true" />
                        <span>
                          {t('landing.quoteForm.prefillBanner', {
                            summary: prefillSummary,
                            defaultValue: `Route prefilled for Step 2: ${prefillSummary}`,
                          })}
                        </span>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <AnimatePresence mode="wait" initial={false}>
                    {step === 1 && (
                      <motion.div
                        key="step-1"
                        initial={{ opacity: 0, x: direction * 18 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: direction * -18 }}
                        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                        className="space-y-4"
                      >
                        <h3 className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                          {t('landing.quoteForm.step1Title', '1. Vehicle details')}
                        </h3>
                        <div className="grid gap-4 sm:grid-cols-3">
                          {([
                            ['vehicleYear', t('landing.quoteForm.vehicleYear', 'Vehicle year'), '2024', 'numeric'],
                            ['vehicleMake', t('landing.quoteForm.vehicleMake', 'Make'), 'Toyota', 'text'],
                            ['vehicleModel', t('landing.quoteForm.vehicleModel', 'Model'), 'Land Cruiser', 'text'],
                          ] as const).map(([name, label, placeholder, type]) => (
                            <div key={name}>
                              <label htmlFor={`quote-${name}`} className={labelBaseClass}>{label}</label>
                              <input
                                {...register(name)}
                                id={`quote-${name}`}
                                inputMode={type === 'numeric' ? 'numeric' : undefined}
                                placeholder={placeholder}
                                className={inputBaseClass}
                              />
                              {errors[name] && <p className="mt-1 text-xs text-[var(--error)]">{errors[name]?.message}</p>}
                            </div>
                          ))}
                        </div>
                      </motion.div>
                    )}

                    {step === 2 && (
                      <motion.div
                        key="step-2"
                        initial={{ opacity: 0, x: direction * 18 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: direction * -18 }}
                        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                        className="space-y-4"
                      >
                        <h3 className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                          {t('landing.quoteForm.step2Title', '2. Origin and destination')}
                        </h3>
                        <div className="grid gap-4 sm:grid-cols-2">
                          {([
                            ['pickupLocation', t('landing.quoteForm.pickupLocation', 'Origin (City / State)'), 'Newark, NJ'],
                            ['destinationProvince', t('landing.quoteForm.destinationProvince', 'Destination province'), 'Herat or Kabul'],
                          ] as const).map(([name, label, placeholder]) => (
                            <div key={name}>
                              <label htmlFor={`quote-${name}`} className={labelBaseClass}>{label}</label>
                              <input {...register(name)} id={`quote-${name}`} placeholder={placeholder} className={inputBaseClass} />
                              {errors[name] && <p className="mt-1 text-xs text-[var(--error)]">{errors[name]?.message}</p>}
                            </div>
                          ))}
                        </div>
                      </motion.div>
                    )}

                    {step === 3 && (
                      <motion.div
                        key="step-3"
                        initial={{ opacity: 0, x: direction * 18 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: direction * -18 }}
                        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                        className="space-y-4"
                      >
                        <h3 className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                          {t('landing.quoteForm.step3Title', '3. Contact details')}
                        </h3>
                        <div className="grid gap-4 sm:grid-cols-2">
                          <div className="sm:col-span-2">
                            <label htmlFor="quote-fullName" className={labelBaseClass}>
                              {t('landing.quoteForm.fullName', 'Full name')}
                            </label>
                            <input
                              {...register('fullName')}
                              id="quote-fullName"
                              type="text"
                              placeholder={t('landing.quoteForm.fullName', 'Full name')}
                              className={inputBaseClass}
                            />
                            {errors.fullName && <p className="mt-1 text-xs text-[var(--error)]">{errors.fullName.message}</p>}
                          </div>
                          <div>
                            <label htmlFor="quote-email" className={labelBaseClass}>
                              {t('landing.quoteForm.email', 'Email address')}
                            </label>
                            <input
                              {...register('email')}
                              id="quote-email"
                              type="email"
                              placeholder="you@example.com"
                              className={inputBaseClass}
                            />
                            {errors.email && <p className="mt-1 text-xs text-[var(--error)]">{errors.email.message}</p>}
                          </div>
                          <div>
                            <label htmlFor="quote-phone" className={labelBaseClass}>
                              {t('landing.quoteForm.phone', 'Phone or WhatsApp')}
                            </label>
                            <input
                              {...register('phone')}
                              id="quote-phone"
                              type="tel"
                              placeholder="+1 (925) 000-0000"
                              className={inputBaseClass}
                            />
                            {errors.phone && <p className="mt-1 text-xs text-[var(--error)]">{errors.phone.message}</p>}
                          </div>
                        </div>
                        <div>
                          <label htmlFor="quote-additionalNotes" className={labelBaseClass}>
                            {t('landing.quoteForm.additionalNotes', 'Additional details (optional)')}
                          </label>
                          <textarea
                            {...register('additionalNotes')}
                            id="quote-additionalNotes"
                            rows={3}
                            placeholder={t(
                              'landing.quoteForm.additionalNotesPlaceholder',
                              'Auction lot #, VIN, running condition, or timing notes',
                            )}
                            className={`${inputBaseClass} resize-none`}
                          />
                        </div>
                        <HumanVerification key={captchaKey} onToken={setTurnstileToken} className="flex justify-center" />
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {submitError && <p className="text-sm text-[var(--error)]" role="alert">{submitError}</p>}
                  <div className="flex items-center justify-between gap-3 pt-1">
                    {step > 1 ? (
                      <button
                        type="button"
                        onClick={prevStep}
                        className="inline-flex h-11 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--background)] px-5 text-sm font-semibold text-[var(--text-primary)] transition-all duration-200 hover:border-[rgba(var(--accent-gold-rgb),0.5)] active:scale-95"
                      >
                        <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
                        {t('landing.quoteForm.back', 'Back')}
                      </button>
                    ) : (
                      <span />
                    )}
                    {step < 3 ? (
                      <button
                        type="submit"
                        className="btn-gold-sheen group inline-flex h-11 items-center gap-2 rounded-full bg-[var(--accent-gold)] px-6 text-sm font-semibold text-[var(--accent-gold-foreground)]"
                      >
                        {t('landing.quoteForm.continue', 'Continue')}
                        <ArrowRight
                          className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
                          aria-hidden="true"
                        />
                      </button>
                    ) : (
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="btn-gold-sheen group inline-flex h-11 items-center gap-2 rounded-full bg-[var(--accent-gold)] px-6 text-sm font-semibold text-[var(--accent-gold-foreground)] disabled:opacity-50"
                      >
                        {isSubmitting
                          ? t('landing.quoteForm.sending', 'Sending request…')
                          : t('landing.quoteForm.submit', 'Request firm quote')}
                        {!isSubmitting && (
                          <ArrowRight
                            className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    )}
                  </div>
                </motion.form>
              )}
            </AnimatePresence>
          </SpotlightCard>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
