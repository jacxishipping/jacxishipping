import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { quoteSchema, validateQuoteStep } from './quote-form-schema';

describe('landing quote form schema', () => {
  it('rejects an incomplete vehicle step', () => {
    const result = validateQuoteStep(1, quoteSchema, {
      fullName: '',
      email: '',
      phone: '',
      vehicleMake: '',
      vehicleModel: '',
      vehicleYear: '',
      pickupLocation: '',
      destinationProvince: '',
    });
    assert.equal(result.success, false);
  });

  it('accepts vehicle details on step 1', () => {
    const result = validateQuoteStep(1, quoteSchema, {
      vehicleMake: 'Toyota',
      vehicleModel: 'Land Cruiser',
      vehicleYear: '2024',
    });
    assert.equal(result.success, true);
  });

  it('rejects incomplete route details on step 2', () => {
    const result = validateQuoteStep(2, quoteSchema, {
      pickupLocation: '',
      destinationProvince: '',
    });
    assert.equal(result.success, false);
  });

  it('rejects invalid contact details on step 3', () => {
    const result = validateQuoteStep(3, quoteSchema, {
      fullName: '',
      email: 'bad',
      phone: '',
    });
    assert.equal(result.success, false);
  });
});
