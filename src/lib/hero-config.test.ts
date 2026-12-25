import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  getHeroAssetUrl,
  HERO_ACT_RANGES,
  formatHeroFrameMetric,
} from './hero-config';

describe('cinematic hero configuration', () => {
  it('uses the HQ vessel only for desktop and the compact vessel for mobile', () => {
    assert.equal(getHeroAssetUrl(false), '/models/jacxi-vessel-hq.glb');
    assert.equal(getHeroAssetUrl(true), '/models/jacxi-vessel.glb');
  });

  it('defines a four-act readable sequence', () => {
    assert.equal(HERO_ACT_RANGES.length, 4);
    assert.deepEqual(HERO_ACT_RANGES[0], [0, 0.16]);
    assert.deepEqual(HERO_ACT_RANGES[3], [0.82, 1]);
  });

  it('formats frame metrics for diagnostic snapshots', () => {
    assert.equal(formatHeroFrameMetric(58.4), '58 fps');
  });
});
