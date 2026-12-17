import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isSessionVersionCurrent } from '../src/lib/session-version.ts';

test('session versions default to zero for existing accounts and tokens', () => {
  assert.equal(isSessionVersionCurrent(undefined, undefined), true);
  assert.equal(isSessionVersionCurrent(undefined, 1), false);
  assert.equal(isSessionVersionCurrent(0, 1), false);
  assert.equal(isSessionVersionCurrent(1, 1), true);
});
