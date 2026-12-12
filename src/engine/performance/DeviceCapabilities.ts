export interface DeviceCapabilities {
  isMobile: boolean;
  devicePixelRatio: number;
  particleBudget: number;
  reducedMotion: boolean;
  webgl2: boolean;
}

/**
 * Capability probe for the cinematic hero. Runs only in the browser; the
 * server-side default is the safe fallback (reduced motion, no WebGL).
 */
export function detectDeviceCapabilities(): DeviceCapabilities {
  if (typeof window === 'undefined') {
    return {
      isMobile: false,
      devicePixelRatio: 1,
      particleBudget: 0,
      reducedMotion: true,
      webgl2: false,
    };
  }

  const isMobile =
    window.matchMedia('(max-width: 820px)').matches ||
    window.matchMedia('(pointer: coarse)').matches;
  const devicePixelRatio = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let webgl2 = false;
  try {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('webgl2');
    webgl2 = Boolean(context);
    context?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    webgl2 = false;
  }

  const cores = navigator.hardwareConcurrency ?? 4;
  const particleBudget = isMobile
    ? 45_000
    : Math.min(180_000, Math.max(90_000, cores * 14_000));

  return { isMobile, devicePixelRatio, particleBudget, reducedMotion, webgl2 };
}
