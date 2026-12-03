'use client';

import { useEffect } from 'react';

/**
 * Reveals landing sections as they scroll into view.
 *
 * The hidden state is applied only after mount, so the page stays fully
 * readable without JavaScript. Sections marked `data-no-reveal` are skipped:
 * a transform on an ancestor would break the sticky process heading.
 */
export default function LandingMotion() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const sections = Array.from(document.querySelectorAll<HTMLElement>('main > section')).filter(
      (section) => !section.hasAttribute('data-no-reveal')
    );

    // The first section is above the fold; animate only what follows.
    const targets = sections.slice(1);
    if (!targets.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: '0px 0px -10% 0px', threshold: 0.04 }
    );

    for (const target of targets) {
      target.classList.add('landing-reveal');
      observer.observe(target);
    }

    return () => observer.disconnect();
  }, []);

  return null;
}
