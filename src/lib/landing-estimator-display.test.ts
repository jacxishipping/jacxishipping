import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  getLandingEstimatorDisplay,
  getQuotePrefillProvince,
  getSelectedEstimatorDestinationId,
} from './landing-estimator-display';

describe('landing estimator display', () => {
  it('uses dispatch-review labels for a custom province', () => {
    assert.deepEqual(getLandingEstimatorDisplay(true), {
      originTransport: 'Dispatch verification',
      oceanAndExport: 'Dispatch verification',
      transit: 'On review',
      status: 'This province is priced directly by dispatch. No route subtotal was invented.',
    });
  });

  it('keeps normal labels for a matched estimate', () => {
    assert.deepEqual(
      getLandingEstimatorDisplay(false),
      {
        originTransport: null,
        oceanAndExport: null,
        transit: null,
        status: null,
      },
    );
  });

  it('clears fallback destination selection for a custom province', () => {
    assert.equal(getSelectedEstimatorDestinationId('Badakhshan', 'kbl'), null);
    assert.equal(getSelectedEstimatorDestinationId(null, 'kbl'), 'kbl');
  });

  it('prefills the custom province instead of fallback destination data', () => {
    assert.equal(getQuotePrefillProvince('Badakhshan', 'Kabul'), 'Badakhshan');
    assert.equal(getQuotePrefillProvince(null, 'Kabul'), 'Kabul');
  });
});
