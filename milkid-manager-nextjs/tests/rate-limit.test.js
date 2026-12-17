import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkRateLimit, resetRateLimit } from '../src/lib/rate-limit.ts';

test('process-local login limiter blocks excess attempts and resets after success', () => {
  const originalNow = Date.now;
  let now = 1_000;
  Date.now = () => now;
  const key = `login-test-${Math.random()}`;

  try {
    assert.deepEqual(checkRateLimit(key, 2, 60_000), { allowed: true, retryAfterSeconds: 0 });
    assert.deepEqual(checkRateLimit(key, 2, 60_000), { allowed: true, retryAfterSeconds: 0 });
    assert.deepEqual(checkRateLimit(key, 2, 60_000), { allowed: false, retryAfterSeconds: 60 });
    resetRateLimit(key);
    assert.equal(checkRateLimit(key, 2, 60_000).allowed, true);
    now += 60_000;
    assert.equal(checkRateLimit(key, 2, 60_000).allowed, true);
  } finally {
    resetRateLimit(key);
    Date.now = originalNow;
  }
});
