export type HeroActRange = readonly [number, number];

export const HERO_ACT_RANGES: readonly HeroActRange[] = [
  [0, 0.16],
  [0.20, 0.42],
  [0.46, 0.78],
  [0.82, 1],
] as const;

export function getHeroAssetUrl(isMobile: boolean): string {
  return isMobile ? '/models/jacxi-vessel.glb' : '/models/jacxi-vessel-hq.glb';
}

export function formatHeroFrameMetric(fps: number): string {
  return `${Math.round(fps)} fps`;
}
