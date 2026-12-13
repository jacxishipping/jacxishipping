import { track } from '@vercel/analytics';

type EventProperties = Record<string, string | number | boolean>;

/**
 * Best-effort product analytics. Never throws into a click handler, and is a
 * no-op when the Vercel Analytics script is unavailable (e.g. local dev).
 */
export function trackEvent(name: string, properties?: EventProperties): void {
  try {
    track(name, properties);
  } catch {
    // Analytics must never break the interaction it measures.
  }
}
