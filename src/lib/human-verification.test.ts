import assert from 'node:assert/strict';
import test from 'node:test';
import { isHumanVerificationConfigured, verifyHumanToken } from './human-verification';

test('skips verification when no Turnstile secret is configured', async () => {
  const previous = process.env.TURNSTILE_SECRET_KEY;
  delete process.env.TURNSTILE_SECRET_KEY;

  assert.equal(isHumanVerificationConfigured(), false);
  assert.deepEqual(await verifyHumanToken('any-token'), { ok: true, configured: false });

  if (previous) process.env.TURNSTILE_SECRET_KEY = previous;
});

test('rejects a missing token when Turnstile is configured', async () => {
  const previous = process.env.TURNSTILE_SECRET_KEY;
  process.env.TURNSTILE_SECRET_KEY = 'test-secret';

  assert.equal(isHumanVerificationConfigured(), true);
  assert.deepEqual(await verifyHumanToken(undefined), { ok: false, configured: true });

  if (previous) process.env.TURNSTILE_SECRET_KEY = previous;
  else delete process.env.TURNSTILE_SECRET_KEY;
});
