import { useState as reactUseState, useEffect as reactUseEffect, useRef as reactUseRef } from 'react';

export interface UseInViewOptions extends IntersectionObserverInit {
  once?: boolean;
}

export function useInView(options?: UseInViewOptions, hooks = { useState: reactUseState, useEffect: reactUseEffect, useRef: reactUseRef }) {
  const { useState, useEffect, useRef } = hooks;
  const [isInView, setIsInView] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // `options` is usually an inline object literal, so it changes identity every
  // render. Depend on its primitive fields instead, and read `once` through a
  // ref so the observer is not torn down and recreated on every render.
  const once = options?.once;
  const onceRef = useRef(once);
  useEffect(() => {
    onceRef.current = once;
  }, [once]);

  const root = options?.root;
  const rootMargin = options?.rootMargin;
  const threshold = options?.threshold;

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setIsInView(true);
        if (onceRef.current) {
          observer.disconnect();
        }
      } else if (!onceRef.current) {
        setIsInView(false);
      }
    }, { root, rootMargin, threshold });

    if (ref.current) {
      observer.observe(ref.current);
    }

    return () => {
      observer.disconnect();
    };
  }, [root, rootMargin, threshold]);

  return { ref, isInView };
}
