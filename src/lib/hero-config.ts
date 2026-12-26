export type HeroActRange = readonly [number, number];

export const HERO_ACT_RANGES: readonly HeroActRange[] = [
  [0, 0.16],
  [0.20, 0.42],
  [0.46, 0.78],
  [0.82, 1],
] as const;

/** Desktop ScrollTrigger pin span in viewport-height percent (tightened from 520%). */
export const HERO_PIN_DISTANCE_PERCENT = 280;

export function getHeroActTargetProgress(actIndex: number): number {
  const clamped = Math.max(0, Math.min(HERO_ACT_RANGES.length - 1, actIndex));
  if (clamped === 0) return 0;
  if (clamped === HERO_ACT_RANGES.length - 1) return 0.96;
  const [start, end] = HERO_ACT_RANGES[clamped];
  return Number(((start + end) / 2).toFixed(3));
}

export function getHeroActIndexForProgress(progress: number): number {
  const clamped = Math.max(0, Math.min(1, progress));
  for (let i = HERO_ACT_RANGES.length - 1; i >= 0; i--) {
    if (clamped >= HERO_ACT_RANGES[i][0]) {
      return i;
    }
  }
  return 0;
}

export function getHeroAssetUrl(isMobile: boolean): string {
  return isMobile ? '/models/jacxi-vessel.glb' : '/models/jacxi-vessel-hq.glb';
}

export function formatHeroFrameMetric(fps: number): string {
  return `${Math.round(fps)} fps`;
}
