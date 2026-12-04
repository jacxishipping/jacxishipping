import { describe, it } from 'node:test';
import assert from 'node:assert';
import { computeCumulativeRefund, roundToCents, withinOneCent } from './money';

describe('computeCumulativeRefund', () => {
  it('allows a full refund of an untouched invoice', () => {
    const result = computeCumulativeRefund(1000, 0, 1000);
    assert.strictEqual(result.allowed, true);
    assert.strictEqual(result.cumulativeRefunded, 1000);
    assert.strictEqual(result.fullyRefunded, true);
    assert.strictEqual(result.remaining, 1000);
  });

  it('tracks cumulative refunds so two 50% refunds reach the fully-refunded state', () => {
    // First 50% refund.
    const first = computeCumulativeRefund(1000, 0, 500);
    assert.strictEqual(first.allowed, true);
    assert.strictEqual(first.fullyRefunded, false);
    assert.strictEqual(first.remaining, 1000);

    // Second 50% refund — measured against what is left, not the original total.
    const second = computeCumulativeRefund(1000, first.cumulativeRefunded, 500);
    assert.strictEqual(second.allowed, true);
    assert.strictEqual(second.cumulativeRefunded, 1000);
    assert.strictEqual(second.fullyRefunded, true);
  });

  it('rejects a refund that exceeds the remaining refundable balance', () => {
    // $600 already refunded; another $500 would total $1100 > $1000.
    const result = computeCumulativeRefund(1000, 600, 500);
    assert.strictEqual(result.allowed, false);
    assert.strictEqual(result.remaining, 400);
  });

  it('refunds only the exact remainder without overshooting', () => {
    const result = computeCumulativeRefund(1000, 750, 250);
    assert.strictEqual(result.allowed, true);
    assert.strictEqual(result.fullyRefunded, true);
  });

  it('treats a cent-level over-request as allowed (rounding tolerance)', () => {
    const result = computeCumulativeRefund(100, 99.99, 0.01);
    assert.strictEqual(result.allowed, true);
    assert.strictEqual(result.cumulativeRefunded, 100);
  });

  it('handles zero and non-finite inputs safely', () => {
    assert.deepStrictEqual(computeCumulativeRefund(0, 0, 0), {
      allowed: true,
      remaining: 0,
      cumulativeRefunded: 0,
      fullyRefunded: true,
    });
    const nonFinite = computeCumulativeRefund(Number.NaN, 0, 100);
    assert.strictEqual(nonFinite.allowed, false);
    assert.strictEqual(nonFinite.remaining, 0);
  });
});

describe('money rounding helpers', () => {
  it('roundToCents rounds half up and guards non-finite', () => {
    assert.strictEqual(roundToCents(10.005), 10.01);
    assert.strictEqual(roundToCents(0.014), 0.01);
    assert.strictEqual(roundToCents(Number.NaN), 0);
  });

  it('withinOneCent compares with cent tolerance', () => {
    assert.strictEqual(withinOneCent(100, 100.004), true);
    assert.strictEqual(withinOneCent(100, 100.01), false);
  });
});
