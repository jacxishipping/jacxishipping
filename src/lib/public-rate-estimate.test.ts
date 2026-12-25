import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { derivePublicRateEstimateState } from './public-rate-estimate';

describe('public rate estimate state', () => {
  it('returns a price only for the selected origin', () => {
    assert.deepEqual(
      derivePublicRateEstimateState({
        fetchOriginState: 'NJ',
        selectedOriginState: 'NJ',
        fetchStatus: 'available',
        averageBaseRate: 1000,
        destinationPrice: 4500,
        vehicleMultiplier: 1.25,
      }),
      { status: 'available', basePrice: 6875 },
    );
  });

  it('shows loading instead of stale origin pricing after switching origins', () => {
    assert.deepEqual(
      derivePublicRateEstimateState({
        fetchOriginState: 'NJ',
        selectedOriginState: 'CA',
        fetchStatus: 'available',
        averageBaseRate: 1000,
        destinationPrice: 4500,
        vehicleMultiplier: 1,
      }),
      { status: 'loading', basePrice: null },
    );
  });

  it('does not calculate a price for unavailable or timed-out responses', () => {
    for (const fetchStatus of ['unavailable', 'loading'] as const) {
      assert.deepEqual(
        derivePublicRateEstimateState({
          fetchOriginState: 'NJ',
          selectedOriginState: 'NJ',
          fetchStatus,
          averageBaseRate: 1000,
          destinationPrice: 4500,
          vehicleMultiplier: 1,
        }),
        fetchStatus === 'loading'
          ? { status: 'loading', basePrice: null }
          : { status: 'unavailable', basePrice: null },
      );
    }
  });

  it('recomputes destination and vehicle changes from the current origin rate', () => {
    assert.deepEqual(
      derivePublicRateEstimateState({
        fetchOriginState: 'NJ',
        selectedOriginState: 'NJ',
        fetchStatus: 'available',
        averageBaseRate: 1200,
        destinationPrice: 4200,
        vehicleMultiplier: 1.5,
      }),
      { status: 'available', basePrice: 8100 },
    );
  });

  it('uses unavailable for an origin without a two-letter state code', () => {
    assert.deepEqual(
      derivePublicRateEstimateState({
        fetchOriginState: 'NJ',
        selectedOriginState: null,
        fetchStatus: 'loading',
        averageBaseRate: null,
        destinationPrice: 4500,
        vehicleMultiplier: 1,
      }),
      { status: 'unavailable', basePrice: null },
    );
  });
});
