'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowDown, ArrowRight, Camera, Check, MapPin, Palette, Play, Share2, Volume2, VolumeX } from 'lucide-react';
import { SiteMark } from '@/components/brand/SiteLogo';
import { detectDeviceCapabilities } from '@/engine/performance/DeviceCapabilities';
import { AmbientAudio } from '@/engine/audio/AmbientAudio';
import HeroRidge from '@/components/landing/HeroRidge';
import { trackEvent } from '@/lib/analytics';
import { createCinematicEngine, type CinematicEngineHandle } from '@/engine/CinematicEngine';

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
    title: 'Connected beyond borders.',
    body: 'A global network. One seamless shipping experience.',
  },
  {
    id: 4,
    eyebrow: 'The reformation',
    title: 'Structure from motion.',
    body: 'Particles reorganise into the shape of a living logistics network.',
  },
  {
    id: 5,
    eyebrow: 'Reassembled',
    title: 'Your vehicle. Our global network.',
    body: 'International vehicle shipping, connected from origin to destination.',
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
  const scrollRangeRef = useRef<{ start: number; end: number } | null>(null);

  const jumpToAct = (index: number) => {
    const range = scrollRangeRef.current;
    const distance = range ? range.end - range.start : window.innerHeight * 5.2;
    const start = range ? range.start : 0;
    window.scrollTo({
      top: start + (index / (ACTS.length - 1)) * distance,
      behavior: 'auto',
    });
  };
  const [phase, setPhase] = useState<'loading' | 'ready' | 'fallback'>('loading');
  const [loadRatio, setLoadRatio] = useState(0);
  const [audioOn, setAudioOn] = useState(false);
  const [colorMode, setColorMode] = useState(0);
  const [shared, setShared] = useState(false);
  const audioRef = useRef<AmbientAudio | null>(null);
  const engineRef = useRef<CinematicEngineHandle | null>(null);

  const COLOR_MODE_LABELS = ['Cargo', 'Gold', 'Route'];

  const cycleColorMode = () => {
    setColorMode((mode) => {
      const next = (mode + 1) % 3;
      if (engineRef.current) engineRef.current.state.colorMode = next;
      return next;
    });
  };

  const downloadFrame = () => {
    const data = engineRef.current?.exportFrame();
    if (!data) return;
    const anchor = document.createElement('a');
    anchor.href = data;
    anchor.download = `jacxi-vessel-${Date.now()}.png`;
    anchor.click();
  };

  const shareAct = () => {
    const act = wrapperRef.current?.dataset.act ?? '1';
    const url = `${window.location.origin}${window.location.pathname}?act=${act}`;
    void navigator.clipboard
      .writeText(url)
      .then(() => {
        setShared(true);
        window.setTimeout(() => setShared(false), 2000);
      })
      .catch(() => {});
  };

  const toggleAudio = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.enabled) {
      audio.disable();
      setAudioOn(false);
      trackEvent('hero_audio', { enabled: false });
      try { window.localStorage.setItem('jacxi.hero.audio', 'off'); } catch {}
    } else {
      void audio
        .enable()
        .then(() => {
          setAudioOn(true);
          trackEvent('hero_audio', { enabled: true });
          try { window.localStorage.setItem('jacxi.hero.audio', 'on'); } catch {}
        })
        .catch(() => setAudioOn(false));
    }
  };

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !canvas) return;

    let cancelled = false;
    let engine: CinematicEngineHandle | null = null;
    let cleanupScroll: (() => void) | null = null;

    const capabilities = detectDeviceCapabilities();
    const audio = new AmbientAudio();
    audioRef.current = audio;
    let lastAct = -1;

    // Restore a previously chosen sound preference on the first gesture -
    // browsers require one before audio can start.
    let restoreAudio: (() => void) | null = null;
    try {
      if (window.localStorage.getItem('jacxi.hero.audio') === 'on') {
        restoreAudio = () => {
          void audio.enable().then(() => setAudioOn(true)).catch(() => {});
        };
        wrapper.addEventListener('pointerdown', restoreAudio, { once: true });
      }
    } catch {
      // Storage unavailable.
    }

    // Dragging the bottom rule scrubs the whole film.
    const scrubber = wrapper.querySelector<HTMLElement>('[data-scrubber]');
    const onScrubDown = (event: PointerEvent) => {
      const update = (clientX: number) => {
        const range = scrollRangeRef.current;
        const start = range ? range.start : 0;
        const distance = range ? range.end - range.start : window.innerHeight * 5.2;
        const fraction = Math.min(1, Math.max(0, clientX / window.innerWidth));
        window.scrollTo({ top: start + fraction * distance });
      };
      update(event.clientX);
      const move = (e: PointerEvent) => update(e.clientX);
      const up = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
    };
    scrubber?.addEventListener('pointerdown', onScrubDown);

    const onScrubKey = (event: KeyboardEvent) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const range = scrollRangeRef.current;
      const start = range ? range.start : 0;
      const distance = range ? range.end - range.start : window.innerHeight * 5.2;
      const current = Math.min(distance, Math.max(0, window.scrollY - start));
      const step =
        event.key === 'Home'
          ? -current
          : event.key === 'End'
            ? distance - current
            : (event.key === 'ArrowRight' ? 1 : -1) * distance * 0.02;
      window.scrollTo({ top: start + Math.min(distance, Math.max(0, current + step)) });
    };
    scrubber?.addEventListener('keydown', onScrubKey);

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

            const actIndex = Math.min(4, Math.floor(self.progress * 5));
            scrubber?.setAttribute('aria-valuenow', String(Math.round(self.progress * 100)));
            if (actIndex !== lastAct) {
              lastAct = actIndex;
              wrapper.dataset.act = String(actIndex + 1);
              wrapper.querySelectorAll<HTMLElement>('[data-rail-dot]').forEach((dot, index) => {
                dot.setAttribute('data-active', index === actIndex ? 'true' : 'false');
              });
              if (actIndex > 0) {
                audio.transition(actIndex === 4 ? 0.6 : 1);
                trackEvent('hero_act', { act: actIndex + 1 });
              }
            }
          },
        },
      });

      timeline.to(state, { progress: 1, duration: 1, ease: 'none' }, 0);
      timeline.to(state, { dissolve: 1, duration: 0.22, ease: 'power2.inOut' }, 0.13);
      timeline.to(state, { orbit: 0.75, duration: 0.22, ease: 'sine.inOut' }, 0.34);
      timeline.to(state, { formation: 1, duration: 0.24, ease: 'power3.inOut' }, 0.56);
      timeline.to(state, { formationB: 1, duration: 0.1, ease: 'power2.inOut' }, 0.7);
      timeline.to(state, { formationC: 1, duration: 0.07, ease: 'power2.inOut' }, 0.73);
      // The vessel is never reassembled: the film settles into the network
      // formation and holds there.
      timeline.to(state, { formationB: 0, formationC: 0, duration: 0.12, ease: 'power2.inOut' }, 0.83);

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
      const ranges = [
        [0, 0.12],
        [0.15, 0.33],
        [0.36, 0.54],
        [0.57, 0.8],
        [0.84, 1],
      ];
      acts.forEach((element, index) => {
        const [start, end] = ranges[index] ?? [0, 1];
        if (index > 0) {
          timeline.to(element, { opacity: 1, y: 0, duration: 0.03, ease: 'power2.out' }, start);
        }
        if (index < acts.length - 1) {
          timeline.to(element, { opacity: 0, y: -18, duration: 0.03, ease: 'power2.in' }, end - 0.02);
        }
      });

      if (process.env.NODE_ENV !== 'production') {
        (window as unknown as { __heroTimeline?: unknown }).__heroTimeline = timeline;
      }

      const trigger = timeline.scrollTrigger;
      if (trigger) {
        scrollRangeRef.current = { start: trigger.start, end: trigger.end };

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
        });
        if (cancelled) {
          engine.dispose();
          return;
        }
        engineRef.current = engine;
        if (process.env.NODE_ENV !== 'production') {
          (window as unknown as { __cinematicHandle?: unknown }).__cinematicHandle = engine;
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
      scrubber?.removeEventListener('pointerdown', onScrubDown);
      scrubber?.removeEventListener('keydown', onScrubKey);
      if (restoreAudio) wrapper.removeEventListener('pointerdown', restoreAudio);
      cleanupScroll?.();
      engine?.dispose();
      engineRef.current = null;
      audio.dispose();
      audioRef.current = null;
    };
  }, []);

  return (
    <div
      ref={wrapperRef}
      className="relative h-[100svh] min-h-[560px] w-full overflow-hidden bg-[var(--background)] text-[var(--text-primary)]"
    >
      <link rel="preload" href="/models/jacxi-vessel.glb" as="fetch" crossOrigin="anonymous" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_55%_at_50%_42%,rgba(var(--accent-gold-rgb),0.14),transparent_70%)]" />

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
        style={{ backgroundImage: "url('/images/jacxi-vessel-preview.png')" }}
        aria-hidden="true"
      >
        {phase === 'fallback' && (
          <div className="absolute inset-0 bg-gradient-to-t from-[var(--background)] via-[var(--background)]/60 to-[var(--background)]/25" />
        )}
      </div>

      {phase !== 'ready' && (
        <HeroRidge className="pointer-events-none absolute inset-x-0 bottom-0 h-[140px] w-full opacity-50" />
      )}

      {phase === 'loading' && <LoadingExperience ratio={loadRatio} />}

      <div className="pointer-events-none absolute right-4 top-1/2 z-10 hidden -translate-y-1/2 flex-col items-end gap-3 sm:flex">
        {ACTS.map((act, index) => (
          <button
            key={act.id}
            type="button"
            onClick={() => jumpToAct(index)}
            aria-label={`Go to act ${act.id}: ${act.eyebrow}`}
            className="pointer-events-auto flex items-center gap-2 text-[9px] font-semibold uppercase tracking-[0.16em] text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
          >
            <span className="hidden lg:inline">{act.eyebrow}</span>
            <span
              data-rail-dot={act.id}
              data-active={index === 0 ? 'true' : 'false'}
              className="h-1.5 w-1.5 rounded-full bg-[var(--border)] transition-[background-color,transform] duration-300 data-[active=true]:scale-150 data-[active=true]:bg-[var(--accent-gold)]"
            />
          </button>
        ))}
      </div>

      <div className="relative z-10 flex h-full flex-col">
        <div className="mx-auto flex w-full max-w-6xl flex-1 items-center px-4 sm:px-6 lg:px-8">
          <div className="relative w-full max-w-xl">
            {ACTS.map((act, index) => (
              <div
                key={act.id}
                data-act={act.id}
                className={
                  index === 0
                    ? 'will-change-transform'
                    : 'absolute inset-0 flex items-center will-change-transform'
                }
                style={{ opacity: index === 0 ? 1 : 0 }}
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
                  <Link
                    href="/#quote"
                    className="group mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-[var(--accent-gold)] px-6 text-sm font-semibold text-[var(--accent-gold-foreground)] transition-opacity duration-300 hover:opacity-90"
                  >
                    Get a shipping quote
                    <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden="true" />
                  </Link>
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
            <Link
              href="/#quote"
              className="inline-flex h-11 items-center gap-2 rounded-full border border-[var(--border)] px-5 text-sm font-semibold text-[var(--text-primary)] transition-colors duration-300 hover:border-[var(--text-primary)] hover:bg-[var(--panel)]"
            >
              Get a quote
            </Link>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={cycleColorMode}
              aria-label={`Particle colours: ${COLOR_MODE_LABELS[colorMode]}. Change colours`}
              title={`Particle colours: ${COLOR_MODE_LABELS[colorMode]}`}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
            >
              <Palette className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={downloadFrame}
              aria-label="Download this frame"
              title="Download this frame"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={shareAct}
              aria-label="Copy a link to this act"
              title="Copy a link to this act"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
            >
              {shared ? <Check className="h-4 w-4 text-[var(--success)]" aria-hidden="true" /> : <Share2 className="h-4 w-4" aria-hidden="true" />}
            </button>
            <button
              type="button"
              onClick={toggleAudio}
              aria-pressed={audioOn}
              aria-label={audioOn ? 'Mute ambient sound' : 'Enable ambient sound'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
            >
              {audioOn ? <Volume2 className="h-4 w-4" aria-hidden="true" /> : <VolumeX className="h-4 w-4" aria-hidden="true" />}
            </button>
            <div data-scroll-hint className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-[var(--text-secondary)]">
            {phase === 'ready' ? (
              <>
                <Play className="h-3 w-3" aria-hidden="true" />
                Scroll to transform
                <ArrowDown className="h-3 w-3 animate-bounce" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => jumpToAct(ACTS.length - 1)}
                  className="ml-2 rounded-full border border-[var(--border)] px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
                >
                  Skip
                </button>
              </>
            ) : (
              <span>JACXI Shipping · North America → Afghanistan</span>
            )}
            </div>
          </div>
        </div>
      </div>

      <div
        data-scrubber
        role="slider"
        aria-label="Animation progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={0}
        tabIndex={0}
        className="absolute inset-x-0 bottom-0 z-10 h-3 cursor-ew-resize touch-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)]"
      >
        <div className="absolute inset-x-0 bottom-0 h-px bg-[var(--border)]" aria-hidden="true">
          <div data-progress className="h-full w-full origin-left bg-[var(--accent-gold)]" />
        </div>
      </div>
    </div>
  );
}
