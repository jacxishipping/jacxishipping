'use client';

import { useEffect } from 'react';

export default function LandingScrollAnimator() {
  useEffect(() => {
    const elements = Array.from(document.querySelectorAll<HTMLElement>('.landing-reveal, .landing-reveal-soft'));

    if (elements.length === 0) {
      return;
    }

    elements.forEach((element) => {
      if (element.style.animationDelay && !element.style.transitionDelay) {
        element.style.transitionDelay = element.style.animationDelay;
      }
    });

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const el = entry.target as HTMLElement;
          if (entry.isIntersecting) {
            el.classList.add('is-visible');
            el.classList.remove('is-above');
            return;
          }

          el.classList.remove('is-visible');
          el.classList.toggle('is-above', entry.boundingClientRect.top < 0);
        });
      },
      {
        rootMargin: '-6% 0px -6% 0px',
        threshold: 0.02,
      }
    );

    elements.forEach((element) => observer.observe(element));

    return () => observer.disconnect();
  }, []);

  return null;
}
