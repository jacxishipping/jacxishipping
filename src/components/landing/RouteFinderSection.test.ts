import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  getLandingEstimatorPrefill,
  recommendLandingCorridor,
} from './RouteFinderSection';
import { LANDING_DESTINATIONS } from '@/lib/landing-data';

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

  it('creates estimator prefill only from the selected province and vehicle class', () => {
    assert.deepEqual(getLandingEstimatorPrefill('Kandahar', 'SUV / Truck'), {
      destinationProvince: 'Kandahar',
      vehicleClass: 'SUV / Truck',
    });
  });

  it('uses destination-specific timing in the recommendation', () => {
    assert.match(
      recommendLandingCorridor('Kandahar', 'Sedan').summary,
      /30–40 days/,
    );
  });

  it('supports estimator handoff for every known province and unknown dispatch review', () => {
    assert.deepEqual(getLandingEstimatorPrefill('Kabul', 'Sedan'), {
      destinationProvince: 'Kabul',
      vehicleClass: 'Sedan',
    });
    assert.deepEqual(getLandingEstimatorPrefill('Unknown Province', 'Van / Cargo'), {
      destinationProvince: 'Unknown Province',
      vehicleClass: 'Van / Cargo',
    });
    for (const destination of LANDING_DESTINATIONS) {
      assert.equal(
        getLandingEstimatorPrefill(destination.province, 'Sedan').destinationProvince,
        destination.province,
      );
    }
  });
});
