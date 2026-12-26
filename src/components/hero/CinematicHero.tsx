'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { ArrowDown, ArrowRight, Move, Search } from 'lucide-react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';

import { detectDeviceCapabilities } from '@/engine/performance/DeviceCapabilities';
import HeroRidge from '@/components/landing/HeroRidge';
import { createCinematicEngine, type CinematicEngineHandle } from '@/engine/CinematicEngine';
import { trackEvent } from '@/lib/analytics';
import {
  getHeroActIndexForProgress,
  getHeroActTargetProgress,
  getHeroAssetUrl,
  HERO_ACT_RANGES,
  HERO_PIN_DISTANCE_PERCENT,
} from '@/lib/hero-config';

interface ActDefinition {
  id: 1 | 2 | 3 | 4;
  stepFallback: string;
  eyebrowFallback: string;
  titleFallback: string;
  bodyFallback: string;
}

const ACTS: readonly ActDefinition[] = [
  {
    id: 1,
    stepFallback: 'Overview',
    eyebrowFallback: 'USA & Canada to Afghanistan',
    titleFallback: 'Ship your vehicle from North America to Afghanistan.',
    bodyFallback:
      'Container and RoRo vehicle shipping via Mersin or the UAE, with customs clearance and delivery to all 34 Afghan provinces.',
  },
  {
    id: 2,
    stepFallback: 'Export',
    eyebrowFallback: 'Pickup & export',
    titleFallback: 'Collected from auctions and dealerships across North America.',
    bodyFallback:
      'Condition photos, export paperwork, and secured container loading handled from origin yard to departure port.',
  },
  {
    id: 3,
    stepFallback: 'Corridors',
    eyebrowFallback: 'Mersin & UAE corridors',
    titleFallback: 'Two proven ocean routes built for reliability.',
    bodyFallback:
      'Sail through Mersin, Turkey or Jebel Ali, UAE on typical 30–45 day transit schedules matched to your destination province.',
  },
  {
    id: 4,
    stepFallback: 'Delivery',
    eyebrowFallback: 'Customs & handover',
    titleFallback: 'Cleared at the border. Delivered to your province.',
    bodyFallback:
      'Coordinated border clearance through Islam Qala and Herat, with onward delivery to Kabul, Kandahar, Mazar-i-Sharif, and beyond.',
  },
] as const;

const MOBILE_ACT_STATES = [
  { progress: 0, dissolve: 0, orbit: 0, formation: 0 },
  { progress: 0.31, dissolve: 0.9, orbit: 0.1, formation: 0 },
  { progress: 0.62, dissolve: 1, orbit: 0.65, formation: 0.55 },
  { progress: 0.96, dissolve: 1, orbit: 0.65, formation: 1 },
] as const;

export default function CinematicHero() {
  const { t } = useTranslation();
  const router = useRouter();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<CinematicEngineHandle | null>(null);
  const scrollTriggerRef = useRef<{ start: number; end: number } | null>(null);
  const gsapRef = useRef<typeof import('gsap').gsap | null>(null);
  const activeActRef = useRef(0);

  const [phase, setPhase] = useState<'loading' | 'ready' | 'fallback'>('loading');
  const [loadRatio, setLoadRatio] = useState(0);
  const [activeAct, setActiveAct] = useState(0);
  const [isMobileViewport, setIsMobileViewport] = useState(false);
  const [isScrollPinned, setIsScrollPinned] = useState(false);
  const [trackingQuery, setTrackingQuery] = useState('');

  const jumpToSection = useCallback((sectionId: string, action: string) => {
    trackEvent('cta_click', { surface: 'hero', action });
    // Instant scroll avoids ScrollTrigger pin cancellation on animated scrolls.
    document.getElementById(sectionId)?.scrollIntoView({ block: 'start', behavior: 'auto' });
  }, []);

  const handleTrackSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const container = trackingQuery.trim();
    trackEvent('cta_click', { surface: 'hero', action: container ? 'track_inline_query' : 'track_inline_open' });
    if (!container) {
      router.push('/tracking');
      return;
    }
    const params = new URLSearchParams({ container });
    router.push(`/tracking?${params.toString()}`);
  };

  const selectAct = useCallback((actIndex: number) => {
    const clamped = Math.max(0, Math.min(ACTS.length - 1, actIndex));
    activeActRef.current = clamped;
    setActiveAct(clamped);

    const trigger = scrollTriggerRef.current;
    if (trigger) {
      const targetProgress = getHeroActTargetProgress(clamped);
      const top = trigger.start + targetProgress * (trigger.end - trigger.start);
      window.scrollTo({ top, behavior: 'auto' });
      return;
    }

    const engine = engineRef.current;
    const preset = MOBILE_ACT_STATES[clamped];
    if (engine && preset) {
      const gsap = gsapRef.current;
      if (gsap) {
        gsap.to(engine.state, {
          ...preset,
          duration: 0.9,
          ease: 'power2.inOut',
          overwrite: true,
        });
      } else {
        Object.assign(engine.state, preset);
      }
    }
  }, []);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !canvas) return;

    let cancelled = false;
    let engine: CinematicEngineHandle | null = null;
    let cleanupScroll: (() => void) | null = null;
    let rafId = 0;

    const capabilities = detectDeviceCapabilities();
    setIsMobileViewport(capabilities.isMobile);

    const heroAssetUrl = getHeroAssetUrl(capabilities.isMobile);
    const assetPreload = document.createElement('link');
    assetPreload.rel = 'preload';
    assetPreload.as = 'fetch';
    assetPreload.href = heroAssetUrl;
    assetPreload.crossOrigin = 'anonymous';
    document.head.appendChild(assetPreload);

    const setupScroll = async () => {
      const { gsap } = await import('gsap');
      gsapRef.current = gsap;
      if (cancelled || !engine) return;

      // Mobile touch devices keep native scrolling unlocked and drive acts via the step controls.
      if (capabilities.isMobile) {
        const requestedAct = Number(new URLSearchParams(window.location.search).get('act'));
        if (Number.isFinite(requestedAct) && requestedAct >= 1 && requestedAct <= ACTS.length) {
          const initialIndex = requestedAct - 1;
          activeActRef.current = initialIndex;
          setActiveAct(initialIndex);
          Object.assign(engine.state, MOBILE_ACT_STATES[initialIndex]);
        } else if (activeActRef.current > 0) {
          Object.assign(engine.state, MOBILE_ACT_STATES[activeActRef.current]);
        }
        return;
      }

      const { ScrollTrigger } = await import('gsap/ScrollTrigger');
      gsap.registerPlugin(ScrollTrigger);
      if (cancelled || !engine) return;

      const acts = [...wrapper.querySelectorAll<HTMLElement>('[data-act]')];
      acts.forEach((element, index) => {
        gsap.set(element, {
          opacity: index === 0 ? 1 : 0,
          y: index === 0 ? 0 : 18,
          pointerEvents: index === 0 ? 'auto' : 'none',
        });
      });

      const state = engine.state;
      const timeline = gsap.timeline({
        scrollTrigger: {
          trigger: wrapper,
          start: 'top top',
          end: `+=${HERO_PIN_DISTANCE_PERCENT}%`,
          scrub: 0.85,
          pin: true,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            if (!engine) return;
            engine.state.velocity = Math.max(-1.2, Math.min(1.2, self.getVelocity() / 9000));
            const nextAct = getHeroActIndexForProgress(self.progress);
            if (nextAct !== activeActRef.current) {
              activeActRef.current = nextAct;
              setActiveAct(nextAct);
            }
          },
        },
      });

      timeline.to(state, { progress: 1, duration: 1, ease: 'none' }, 0);
      timeline.to(state, { dissolve: 1, duration: 0.2, ease: 'power2.inOut' }, 0.14);
      timeline.to(state, { orbit: 0.65, duration: 0.18, ease: 'sine.inOut' }, 0.32);
      timeline.to(state, { formation: 1, duration: 0.28, ease: 'power3.inOut' }, 0.48);

      const progressBar = wrapper.querySelector<HTMLElement>('[data-progress]');
      if (progressBar) {
        gsap.set(progressBar, { scaleX: 0 });
        timeline.to(progressBar, { scaleX: 1, duration: 1, ease: 'none' }, 0);
      }

      const hint = wrapper.querySelector<HTMLElement>('[data-scroll-hint]');
      if (hint) {
        timeline.to(hint, { opacity: 0, duration: 0.05, ease: 'none' }, 0.06);
      }

      const ranges = HERO_ACT_RANGES;
      acts.forEach((element, index) => {
        const [start, end] = ranges[index] ?? [0, 1];
        if (index > 0) {
          timeline.to(element, { opacity: 1, y: 0, duration: 0.035, ease: 'power2.out' }, start);
          timeline.set(element, { pointerEvents: 'auto' }, start);
        }
        if (index < acts.length - 1) {
          timeline.to(element, { opacity: 0, y: -16, duration: 0.035, ease: 'power2.in' }, end - 0.02);
          timeline.set(element, { pointerEvents: 'none' }, end);
        }
      });

      if (process.env.NODE_ENV !== 'production') {
        (window as unknown as { __heroTimeline?: unknown }).__heroTimeline = timeline;
      }

      const trigger = timeline.scrollTrigger;
      if (trigger) {
        scrollTriggerRef.current = trigger;
        setIsScrollPinned(true);

        const requestedAct = Number(new URLSearchParams(window.location.search).get('act'));
        const initialActIndex =
          Number.isFinite(requestedAct) && requestedAct >= 1 && requestedAct <= ACTS.length
            ? requestedAct - 1
            : activeActRef.current;

        if (initialActIndex > 0) {
          const scrollToInitialAct = () => {
            const targetProgress = getHeroActTargetProgress(initialActIndex);
            window.scrollTo({
              top: trigger.start + targetProgress * (trigger.end - trigger.start),
              behavior: 'auto',
            });
          };
          const runDeepLink = () => window.setTimeout(scrollToInitialAct, 400);
          if (document.readyState === 'complete') {
            runDeepLink();
          } else {
            window.addEventListener('load', runDeepLink, { once: true });
          }
        }
      }

      cleanupScroll = () => {
        scrollTriggerRef.current = null;
        setIsScrollPinned(false);
        timeline.scrollTrigger?.kill();
        timeline.kill();
      };
    };

    const startEngine = async () => {
      const deviceMemory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
      const cores = navigator.hardwareConcurrency ?? 4;
      const lowPower = deviceMemory <= 2 || (capabilities.isMobile && cores <= 2);
      if (!capabilities.webgl2 || capabilities.reducedMotion || lowPower) {
        setPhase('fallback');
        return;
      }

      try {
        engine = await createCinematicEngine(canvas, {
          capabilities,
          onLoadProgress: (ratio) => {
            if (!cancelled) setLoadRatio(ratio);
          },
          onContextLost: () => {
            if (!cancelled) setPhase('fallback');
          },
          onMetrics: (metrics) => {
            if (cancelled) return;
            wrapper.dataset.heroFps = String(metrics.fps);
            wrapper.dataset.heroModelLoadMs = String(metrics.modelLoadMs);
            wrapper.dataset.heroResolutionScale = String(metrics.resolutionScale);
          },
        });
        if (cancelled) {
          engine.dispose();
          return;
        }
        engineRef.current = engine;
        setPhase('ready');
        await setupScroll();
      } catch (error) {
        console.error('Cinematic hero failed to initialise:', error);
        if (!cancelled) setPhase('fallback');
      }
    };

    // Let the first HTML + priority poster paint commit before WebGL setup.
    rafId = window.requestAnimationFrame(() => {
      void startEngine();
    });

    let dragging = false;
    let dragX = 0;
    let dragY = 0;

    const onPointerMove = (event: PointerEvent) => {
      engine?.setPointer(event.clientX, event.clientY, true);
      if (dragging && (event.buttons & 1) === 1) {
        engine?.orbitBy(event.clientX - dragX, event.clientY - dragY);
        dragX = event.clientX;
        dragY = event.clientY;
      }
    };
    const onPointerLeave = () => {
      engine?.setPointer(0, 0, false);
      dragging = false;
    };
    const onDeviceOrientation = (event: DeviceOrientationEvent) => {
      if (event.gamma == null || event.beta == null) return;
      if (!window.matchMedia('(pointer: coarse)').matches) return;
      engine?.setPointer(
        Math.max(-1, Math.min(1, event.gamma / 35)),
        Math.max(-1, Math.min(1, (event.beta - 45) / 35)),
        true
      );
    };
    window.addEventListener('deviceorientation', onDeviceOrientation);

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement;
      if (target.closest('button, a, form, input, select, textarea, [data-scrubber], [role="tab"]')) return;
      dragging = true;
      dragX = event.clientX;
      dragY = event.clientY;
      engine?.triggerImpulse(event.clientX, event.clientY);
    };
    const onPointerUp = () => {
      dragging = false;
    };

    wrapper.addEventListener('pointermove', onPointerMove);
    wrapper.addEventListener('pointerleave', onPointerLeave);
    wrapper.addEventListener('pointerdown', onPointerDown);
    wrapper.addEventListener('pointerup', onPointerUp);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      wrapper.removeEventListener('pointermove', onPointerMove);
      wrapper.removeEventListener('pointerleave', onPointerLeave);
      wrapper.removeEventListener('pointerdown', onPointerDown);
      wrapper.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('deviceorientation', onDeviceOrientation);
      cleanupScroll?.();
      assetPreload.remove();
      engineRef.current = null;
      engine?.dispose();
    };
  }, []);

  const loadPercent = Math.round(loadRatio * 100);
  const progressFraction =
    phase === 'loading'
      ? Math.max(0.06, loadRatio)
      : (activeAct + 1) / ACTS.length;

  return (
    <section
      ref={wrapperRef}
      data-hero-root
      aria-label={t('hero.cinematic.acts.1.eyebrow', 'USA & Canada to Afghanistan')}
      className={`relative h-[100svh] min-h-[600px] w-full overflow-hidden bg-[var(--background)] text-[var(--text-primary)] ${
        phase === 'ready' ? 'cursor-grab active:cursor-grabbing' : ''
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_60%_at_50%_82%,rgba(255,176,103,0.16),transparent_62%),linear-gradient(180deg,var(--background)_16%,rgba(var(--accent-gold-rgb),0.08))]"
      />

      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={`absolute inset-0 h-full w-full transition-opacity duration-700 ${
          phase === 'ready' ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Immediate LCP poster: visible on first paint and cross-faded out once WebGL is ready */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 transition-opacity duration-700 ${
          phase === 'ready' ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <Image
          src="/images/jacxi-vessel-preview.png"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover object-center brightness-[0.94] contrast-[1.08] saturate-[0.94]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[var(--background)] via-[var(--background)]/45 to-[var(--background)]/20" />
      </div>

      {/* Directional scrim on the reading side (flips automatically in RTL) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 start-0 z-[5] w-full bg-gradient-to-r from-[var(--background)]/95 via-[var(--background)]/82 to-[var(--background)]/35 rtl:bg-gradient-to-l sm:w-[60%] sm:from-[var(--background)] sm:via-[var(--background)]/85 sm:to-transparent"
      />

      {phase !== 'ready' && (
        <HeroRidge className="pointer-events-none absolute inset-x-0 bottom-0 h-[140px] w-full opacity-45" />
      )}

      <div className="relative z-10 flex h-full flex-col pt-16">
        <div className="mx-auto flex w-full max-w-6xl flex-1 items-center px-4 sm:px-6 lg:px-8">
          <div className="grid w-full max-w-xl">
            {ACTS.map((act, index) => {
              const isCurrent = activeAct === index;
              const eyebrow = t(`hero.cinematic.acts.${act.id}.eyebrow`, act.eyebrowFallback);
              const title = t(`hero.cinematic.acts.${act.id}.title`, act.titleFallback);
              const body = t(`hero.cinematic.acts.${act.id}.body`, act.bodyFallback);
              const HeadingTag = index === 0 ? 'h1' : 'h2';

              return (
                <div
                  key={act.id}
                  data-act={act.id}
                  aria-hidden={!isCurrent}
                  className={`relative col-start-1 row-start-1 flex flex-col justify-center will-change-transform ${
                    isScrollPinned
                      ? ''
                      : isCurrent
                        ? 'pointer-events-auto translate-y-0 opacity-100 transition-all duration-300'
                        : 'pointer-events-none translate-y-3 opacity-0 transition-all duration-300'
                  }`}
                >
                  <p className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--accent-gold-text)]">
                    <span className="h-px w-6 shrink-0 bg-[var(--accent-gold)]" aria-hidden="true" />
                    <span>{eyebrow}</span>
                  </p>
                  <HeadingTag className="mt-4 text-3xl font-semibold leading-[1.06] tracking-[-0.035em] text-[var(--text-primary)] sm:text-5xl lg:text-[3.5rem]">
                    {title}
                  </HeadingTag>
                  <p className="mt-4 max-w-lg text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
                    {body}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom action bar: Quote CTA + inline Container/VIN tracker + Act scrubber */}
        <div className="mx-auto w-full max-w-6xl px-4 pb-6 sm:px-6 sm:pb-8 lg:px-8">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <a
                href="#quote"
                onClick={(event) => {
                  event.preventDefault();
                  jumpToSection('quote', 'quote');
                }}
                className="btn-gold-sheen group inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-[var(--accent-gold)] px-6 text-sm font-semibold text-[var(--accent-gold-foreground)]"
              >
                <span>{t('hero.cinematic.quoteCta', 'Get a shipping quote')}</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
                  aria-hidden="true"
                />
              </a>

              <form
                onSubmit={handleTrackSubmit}
                className="flex min-h-[52px] w-full items-center rounded-full border border-[var(--border)] bg-[var(--panel)]/90 ps-3.5 pe-1 backdrop-blur-md transition-all duration-200 focus-within:border-[var(--accent-gold)] focus-within:shadow-[0_0_0_3px_rgba(var(--accent-gold-rgb),0.18)] sm:h-11 sm:min-h-0 sm:w-[290px]"
              >
                <Search className="h-4 w-4 shrink-0 text-[var(--text-secondary)] transition-colors" aria-hidden="true" />
                <input
                  type="text"
                  value={trackingQuery}
                  onChange={(event) => setTrackingQuery(event.target.value)}
                  placeholder={t('hero.cinematic.trackPlaceholder', 'Container # or VIN')}
                  aria-label={t('hero.cinematic.trackAriaLabel', 'Container number or VIN')}
                  className="w-full min-w-0 bg-transparent px-2.5 text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-secondary)]/80"
                />
                <button
                  type="submit"
                  className="inline-flex h-11 shrink-0 items-center justify-center rounded-full bg-[var(--text-primary)] px-4 text-xs font-semibold text-[var(--panel)] transition-all duration-150 hover:opacity-90 active:scale-95 sm:h-9 sm:px-3.5"
                >
                  {t('hero.cinematic.trackButton', 'Track')}
                </button>
              </form>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 lg:flex-col lg:items-end lg:gap-2">
              <nav
                data-scrubber
                aria-label={t('hero.cinematic.actsNavLabel', 'Hero story steps')}
                className="flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--panel)]/85 p-1 backdrop-blur-md"
              >
                {ACTS.map((act, index) => {
                  const isActive = activeAct === index;
                  const stepLabel = t(`hero.cinematic.acts.${act.id}.step`, act.stepFallback);
                  return (
                    <button
                      key={act.id}
                      type="button"
                      onClick={() => selectAct(index)}
                      aria-current={isActive ? 'step' : undefined}
                      className={`relative inline-flex h-11 items-center justify-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors duration-200 active:scale-95 sm:h-8 ${
                        isActive
                          ? 'text-[var(--panel)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="hero-act-pill"
                          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                          className="absolute inset-0 rounded-full bg-[var(--text-primary)]"
                          aria-hidden="true"
                        />
                      )}
                      <span className="relative z-10 font-mono text-[10px] opacity-75">0{act.id}</span>
                      <span className="relative z-10 hidden sm:inline">{stepLabel}</span>
                    </button>
                  );
                })}
              </nav>

              <div className="flex items-center gap-3 text-[11px] font-medium text-[var(--text-secondary)]">
                <div data-scroll-hint className="flex items-center gap-1.5">
                  {phase === 'loading' ? (
                    <>
                      <span
                        className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--accent-gold)]"
                        aria-hidden="true"
                      />
                      <span>
                        {t('hero.cinematic.hintLoading', 'Loading 3D vessel')}
                        {loadPercent > 0 ? ` · ${loadPercent}%` : ''}
                      </span>
                    </>
                  ) : phase === 'ready' ? (
                    isMobileViewport ? (
                      <span>{t('hero.cinematic.hintMobile', 'Tap steps to explore')}</span>
                    ) : (
                      <>
                        <Move className="h-3 w-3 text-[var(--accent-gold-text)]" aria-hidden="true" />
                        <span>{t('hero.cinematic.hintDesktop', 'Drag to inspect · Scroll to explore')}</span>
                      </>
                    )
                  ) : (
                    <span>{t('hero.cinematic.hintFallback', 'USA & Canada → Afghanistan · 34 provinces')}</span>
                  )}
                </div>

                <span className="h-3 w-px bg-[var(--border)]" aria-hidden="true" />

                <a
                  href="#calculator"
                  onClick={(event) => {
                    event.preventDefault();
                    jumpToSection('calculator', 'skip_to_rates');
                  }}
                  className="inline-flex items-center gap-1 font-semibold text-[var(--text-primary)] transition-colors hover:text-[var(--accent-gold-text)]"
                >
                  <span>{t('hero.cinematic.skipToRates', 'Jump to rates')}</span>
                  <ArrowDown className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom hairline progress bar (reflects model load, scroll scrub, or active step) */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-0.5 bg-[var(--border)]"
        aria-hidden="true"
      >
        <div
          data-progress
          className="h-full w-full origin-left bg-[var(--accent-gold)] transition-transform duration-300 ease-out rtl:origin-right"
          style={isScrollPinned ? undefined : { transform: `scaleX(${progressFraction})` }}
        />
      </div>
    </section>
  );
}
