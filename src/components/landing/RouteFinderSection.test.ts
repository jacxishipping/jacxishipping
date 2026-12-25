import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { recommendLandingCorridor } from './RouteFinderSection';

describe('landing route recommendations', () => {
  it('recommends Mersin for Herat', () => {
    assert.equal(recommendLandingCorridor('Herat', 'Sedan').corridorId, 'mersin');
  });

  it('recommends UAE for Kabul', () => {
    assert.equal(recommendLandingCorridor('Kabul', 'SUV / Truck').corridorId, 'uae');
  });

  it('recommends UAE for Kandahar', () => {
    assert.equal(recommendLandingCorridor('Kandahar', 'Van / Cargo').corridorId, 'uae');
  });

  it('requires dispatch review for unknown provinces', () => {
    const recommendation = recommendLandingCorridor('Unknown Province', 'Sedan');
    assert.equal(recommendation.corridorId, null);
    assert.match(recommendation.title, /Dispatch review/i);
  });
});
