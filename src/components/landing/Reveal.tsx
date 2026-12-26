'use client';

import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';

interface RevealProps {
  children: ReactNode;
  className?: string;
  /** Stagger in milliseconds for entrance animations (exits run immediately). */
  delay?: number;
  /**
   * `rise` slides content vertically with a subtle scale; `fade` applies a
   * gentler vertical fade suited for whole-section wrappers.
   */
  variant?: 'rise' | 'fade';
  /** Set true to animate in once without exiting on scroll away. */
  once?: boolean;
}

export default function Reveal({
  children,
  className,
  delay = 0,
  variant = 'rise',
  once = false,
}: RevealProps) {
  const observerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const target = observerRef.current;
    const content = contentRef.current;
    if (!target || !content) return;

    // Cosmetic only: mutate classes/attributes directly so scroll transitions
    // never re-render the subtree or reset state in interactive children.
    const setVisible = () => {
      content.dataset.revealState = 'visible';
      content.classList.add('reveal-visible');
    };

    const setHidden = (direction: 'above' | 'below') => {
      content.dataset.revealState = direction;
      content.classList.remove('reveal-visible');
    };

    if (typeof IntersectionObserver === 'undefined') {
      setVisible();
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible();
            if (once) observer.disconnect();
          } else if (!once) {
            const direction = entry.boundingClientRect.top < 0 ? 'above' : 'below';
            setHidden(direction);
          }
        }
      },
      { threshold: 0.01, rootMargin: '-6% 0px -6% 0px' },
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [once]);

  const innerHeightClass = className?.includes('h-full') ? 'h-full' : '';

  return (
    <div ref={observerRef} className={className}>
      <div
        ref={contentRef}
        data-reveal-state="below"
        className={`reveal ${variant === 'fade' ? 'reveal-fade' : ''} ${innerHeightClass}`}
        style={{ '--reveal-delay': `${delay}ms` } as CSSProperties}
      >
        {children}
      </div>
    </div>
  );
}
