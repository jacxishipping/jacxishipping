'use client';

import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';

interface RevealProps {
  children: ReactNode;
  className?: string;
  /** Stagger in milliseconds. */
  delay?: number;
  /**
   * `rise` slides content up; `fade` only fades. Use `fade` around whole
   * sections so the wrapper never becomes a containing block mid-animation.
   */
  variant?: 'rise' | 'fade';
}

export default function Reveal({ children, className, delay = 0, variant = 'rise' }: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    // Cosmetic only: toggle the class directly so a reveal never re-renders
    // the subtree (and never resets state in interactive children).
    const show = () => element.classList.add('reveal-visible');

    if (typeof IntersectionObserver === 'undefined') {
      show();
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            show();
            observer.disconnect();
          }
        }
      },
      { threshold: 0.01, rootMargin: '0px 0px 80px 0px' }
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`reveal ${variant === 'fade' ? 'reveal-fade' : ''} ${className ?? ''}`}
      style={{ '--reveal-delay': `${delay}ms` } as CSSProperties}
    >
      {children}
    </div>
  );
}
