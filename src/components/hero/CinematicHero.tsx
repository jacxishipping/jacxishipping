'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowDown, ArrowRight, MapPin, Play } from 'lucide-react';

import { SiteMark } from '@/components/brand/SiteLogo';
import { detectDeviceCapabilities } from '@/engine/performance/DeviceCapabilities';
import HeroRidge from '@/components/landing/HeroRidge';
import { createCinematicEngine, type CinematicEngineHandle } from '@/engine/CinematicEngine';
import { getHeroAssetUrl, HERO_ACT_RANGES } from '@/lib/hero-config';

interface ActCopy {
  id: number;
  eyebrow: string;
  title: string;
  body: string;
  cta?: boolean;
}

const ACTS: ActCopy[] = [
  {
    id: 1,
    eyebrow: 'JACXI Shipping',
    title: 'Global vehicle logistics.',
    body: 'Moving the world. One vehicle at a time.',
  },
  {
    id: 2,
    eyebrow: 'The transformation',
    title: 'Every detail, accounted for.',
    body: 'Hull, decks, cargo and bridge dissolve into a stream of data.',
  },
  {
    id: 3,
    eyebrow: 'The network',
    title: 'One connected global network.',
    body: 'Origin, ocean freight and destination move as one.',
  },
  {
    id: 4,
    eyebrow: 'Your vehicle',
    title: 'Connected from origin to destination.',
    body: 'International vehicle shipping, with every movement accounted for.',
    cta: true,
  },
];

function LoadingExperience({ ratio }: { ratio: number }) {
  const percent = Math.round(ratio * 100);
  return (
    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-6 bg-[var(--background)] text-[var(--text-primary)]">
      <div className="flex items-center gap-3">
        <SiteMark size={34} className="h-9 w-9" />
        <span className="text-lg font-semibold tracking-[0.18em]">JACXI SHIPPING</span>
      </div>
      <div className="h-px w-56 overflow-hidden bg-[var(--border)]">
        <div
          className="h-full bg-[var(--accent-gold)] transition-[width] duration-300 ease-out"
          style={{ width: `${Math.max(8, percent)}%` }}
        />
      </div>
      <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-[var(--text-secondary)]">
        Preparing the vessel {percent > 0 ? `${percent}%` : ''}
      </p>
    </div>
  );
}

export default function CinematicHero() {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<'loading' | 'ready' | 'fallback'>('loading');
  const [loadRatio, setLoadRatio] = useState(0);


  const scrollToQuote = () => {
    // Instant, not smooth: the pinned ScrollTrigger cancels animated scrolls.
    document.getElementById('quote')?.scrollIntoView({ block: 'start' });
  };

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !canvas) return;

    let cancelled = false;
    let engine: CinematicEngineHandle | null = null;
    let cleanupScroll: (() => void) | null = null;

    const capabilities = detectDeviceCapabilities();
    const heroAssetUrl = getHeroAssetUrl(capabilities.isMobile);
    const assetPreload = document.createElement('link');
    assetPreload.rel = 'preload';
    assetPreload.as = 'fetch';
    assetPreload.href = heroAssetUrl;
    assetPreload.crossOrigin = 'anonymous';
    document.head.appendChild(assetPreload);



    const setupScroll = async () => {
      const { gsap } = await import('gsap');
      const { ScrollTrigger } = await import('gsap/ScrollTrigger');
      gsap.registerPlugin(ScrollTrigger);
      if (cancelled || !engine) return;

      const state = engine.state;
      const timeline = gsap.timeline({
        scrollTrigger: {
          trigger: wrapper,
          start: 'top top',
          end: '+=520%',
          scrub: 0.9,
          pin: true,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            if (!engine) return;
            // Fast flicks give the particle cloud a directional trail.
            engine.state.velocity = Math.max(-1.2, Math.min(1.2, self.getVelocity() / 9000));

          },
        },
      });

      timeline.to(state, { progress: 1, duration: 1, ease: 'none' }, 0);
      timeline.to(state, { dissolve: 1, duration: 0.20, ease: 'power2.inOut' }, 0.14);
      timeline.to(state, { orbit: 0.65, duration: 0.18, ease: 'sine.inOut' }, 0.32);
      timeline.to(state, { formation: 1, duration: 0.28, ease: 'power3.inOut' }, 0.48);

      const progressBar = wrapper.querySelector<HTMLElement>('[data-progress]');
      if (progressBar) {
        // The Tailwind scale utility uses the `scale` property, which GSAP's
        // transform cannot override, so seed the start value with GSAP.
        gsap.set(progressBar, { scaleX: 0 });
        timeline.to(progressBar, { scaleX: 1, duration: 1, ease: 'none' }, 0);
      }
      const hint = wrapper.querySelector<HTMLElement>('[data-scroll-hint]');
      if (hint) timeline.to(hint, { opacity: 0, duration: 0.04, ease: 'none' }, 0.04);

      const acts = [...wrapper.querySelectorAll<HTMLElement>('[data-act]')];
      const ranges = HERO_ACT_RANGES;
      acts.forEach((element, index) => {
        const [start, end] = ranges[index] ?? [0, 1];
        if (index > 0) {
          timeline.to(element, { opacity: 1, y: 0, duration: 0.03, ease: 'power2.out' }, start);
          timeline.set(element, { pointerEvents: 'auto' }, start);
        }
        if (index < acts.length - 1) {
          timeline.to(element, { opacity: 0, y: -18, duration: 0.03, ease: 'power2.in' }, end - 0.02);
          timeline.set(element, { pointerEvents: 'none' }, end);
        }
      });

      if (process.env.NODE_ENV !== 'production') {
        (window as unknown as { __heroTimeline?: unknown }).__heroTimeline = timeline;
      }

      const trigger = timeline.scrollTrigger;
      if (trigger) {

        // Deep link into a specific act: /?act=3. Runs after load so the
        // router's own scroll restoration cannot pull it back to the top.
        const requestedAct = Number(new URLSearchParams(window.location.search).get('act'));
        if (Number.isFinite(requestedAct) && requestedAct >= 1 && requestedAct <= ACTS.length) {
          const scrollToAct = () => {
            window.scrollTo({
              top: trigger.start + ((requestedAct - 1) / (ACTS.length - 1)) * (trigger.end - trigger.start),
            });
          };
          const runDeepLink = () => window.setTimeout(scrollToAct, 1500);
          if (document.readyState === 'complete') {
            runDeepLink();
          } else {
            window.addEventListener('load', runDeepLink, { once: true });
          }
        }
      }

      cleanupScroll = () => {
        timeline.scrollTrigger?.kill();
        timeline.kill();
      };
    };

    void (async () => {
      const deviceMemory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
      const cores = navigator.hardwareConcurrency ?? 4;
      // Cores alone are a poor signal (a 2-core laptop can still have a GPU);
      // only downgrade low-memory devices, or weak mobile ones.
      const lowPower = deviceMemory <= 2 || (capabilities.isMobile && cores <= 2);
      if (!capabilities.webgl2 || capabilities.reducedMotion || lowPower) {
        setPhase('fallback');
        return;
      }

      try {
        // Let the poster/HTML paint before paying for WebGL setup.
        await new Promise((resolve) => window.setTimeout(resolve, 180));
        if (cancelled) return;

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
        setPhase('ready');
        await setupScroll();
      } catch (error) {
        console.error('Cinematic hero failed to initialise:', error);
        if (!cancelled) setPhase('fallback');
      }
    })();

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
      if (target.closest('button, a, input, select, textarea, [data-scrubber], [role="tab"]')) return;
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
      wrapper.removeEventListener('pointermove', onPointerMove);
      wrapper.removeEventListener('pointerleave', onPointerLeave);
      wrapper.removeEventListener('pointerdown', onPointerDown);
      wrapper.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('deviceorientation', onDeviceOrientation);
      cleanupScroll?.();
      assetPreload.remove();
      engine?.dispose();
    };
  }, []);

  return (
    <div
      ref={wrapperRef}
      className="relative h-[100svh] min-h-[560px] w-full overflow-hidden bg-[var(--background)] text-[var(--text-primary)]"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_60%_at_50%_82%,rgba(255,176,103,0.18),transparent_62%),linear-gradient(180deg,var(--background)_18%,rgba(var(--accent-gold-rgb),0.10))]" />

      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={`absolute inset-0 h-full w-full transition-opacity duration-700 ${
          phase === 'ready' ? 'opacity-100' : 'opacity-0'
        }`}
      />

      <div
        className={`absolute inset-0 bg-cover bg-center transition-opacity duration-700 ${
          phase === 'ready' ? 'opacity-0' : 'opacity-100'
        }`}
        style={{
          backgroundImage: "url('/images/jacxi-vessel-preview.png')",
          filter: 'brightness(.92) contrast(1.12) saturate(.92)',
        }}
        aria-hidden="true"
      >
        {phase === 'fallback' && (
          <div className="absolute inset-0 bg-gradient-to-t from-[var(--background)] via-[var(--background)]/60 to-[var(--background)]/25" />
        )}
      </div>

      <div className="pointer-events-none absolute inset-y-0 left-0 z-[5] w-[58%] bg-gradient-to-r from-[var(--background)] via-[var(--background)]/78 to-transparent sm:w-[52%]" />

      {phase !== 'ready' && (
        <HeroRidge className="pointer-events-none absolute inset-x-0 bottom-0 h-[140px] w-full opacity-50" />
      )}

      {phase === 'loading' && <LoadingExperience ratio={loadRatio} />}


      <div className="relative z-10 flex h-full flex-col">
        <div className="mx-auto flex w-full max-w-6xl flex-1 items-center px-4 sm:px-6 lg:px-8">
          <div className="relative w-full max-w-xl">
            {ACTS.map((act, index) => (
              <div
                key={act.id}
                data-act={act.id}
                className={
                  index === 0
                    ? 'will-change-transform before:pointer-events-none before:absolute before:-inset-x-8 before:-inset-y-6 before:-z-10 before:rounded-[2rem] before:bg-[linear-gradient(90deg,rgba(var(--background-rgb),0.88),rgba(var(--background-rgb),0.56),transparent)] before:blur-[1px]'
                    : 'absolute inset-0 flex items-center will-change-transform before:pointer-events-none before:absolute before:-inset-x-8 before:-inset-y-6 before:-z-10 before:rounded-[2rem] before:bg-[linear-gradient(90deg,rgba(var(--background-rgb),0.86),rgba(var(--background-rgb),0.48),transparent)]'
                }
                style={{ opacity: index === 0 ? 1 : 0, pointerEvents: index === 0 ? 'auto' : 'none' }}
              >
                <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.24em] text-[var(--accent-gold-text)]">
                  <span className="h-px w-6 bg-[var(--accent-gold)]" aria-hidden="true" />
                  {act.eyebrow}
                </p>
                <h1 className="mt-4 text-4xl font-semibold leading-[1.02] tracking-[-0.04em] sm:text-5xl lg:text-6xl">
                  {act.title}
                </h1>
                <p className="mt-4 max-w-md text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
                  {act.body}
                </p>
                {index === 0 && phase === 'fallback' && (
                  <details className="mt-6 max-w-md text-sm text-[var(--text-secondary)]">
                    <summary className="cursor-pointer font-semibold text-[var(--text-primary)]">
                      Read the five-act story
                    </summary>
                    <ol className="mt-3 space-y-3">
                      {ACTS.map((storyAct) => (
                        <li key={storyAct.id}>
                          <span className="font-semibold text-[var(--text-primary)]">{storyAct.title}</span>{' '}
                          {storyAct.body}
                        </li>
                      ))}
                    </ol>
                  </details>
                )}
                {act.cta && (
                  <a
                    href="#quote"
                    onClick={(event) => {
                      event.preventDefault();
                      scrollToQuote();
                    }}
                    className="group relative z-20 mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-[var(--accent-gold)] px-6 text-sm font-semibold text-[var(--accent-gold-foreground)] transition-opacity duration-300 hover:opacity-90"
                  >
                    Get a shipping quote
                    <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden="true" />
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-4 pb-8 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/tracking"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-[var(--accent-gold)] px-5 text-sm font-semibold text-[var(--accent-gold-foreground)] transition-opacity duration-300 hover:opacity-90"
            >
              <MapPin className="h-4 w-4" aria-hidden="true" />
              Track your shipment
            </Link>
            <a
              href="#quote"
              onClick={(event) => {
                event.preventDefault();
                scrollToQuote();
              }}
              className="inline-flex h-11 items-center gap-2 rounded-full border border-[var(--border)] px-5 text-sm font-semibold text-[var(--text-primary)] transition-colors duration-300 hover:border-[var(--text-primary)] hover:bg-[var(--panel)]"
            >
              Get a quote
            </a>
          </div>

          <div className="flex items-center gap-3">
            <div data-scroll-hint className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-[var(--text-secondary)]">
            {phase === 'ready' ? (
              <>
                <Play className="h-3 w-3" aria-hidden="true" />
                Scroll to transform
                <ArrowDown className="h-3 w-3 animate-bounce" aria-hidden="true" />
              </>
            ) : (
              <span>JACXI Shipping · North America → Afghanistan</span>
            )}
            </div>
          </div>
        </div>
      </div>

      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-px bg-[var(--border)]"
        aria-hidden="true"
      >
        <div data-progress className="h-full w-full origin-left bg-[var(--accent-gold)]" />
      </div>
    </div>
  );
}
