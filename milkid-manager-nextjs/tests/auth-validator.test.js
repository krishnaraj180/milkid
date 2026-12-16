import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changeEmailSchema, strongPasswordSchema } from '../src/validators/auth.validator.ts';

test('credential validation enforces password strength and normalizes new email addresses', () => {
  assert.equal(strongPasswordSchema.safeParse('StrongPass123').success, true);
  assert.equal(strongPasswordSchema.safeParse('short').success, false);

  const parsed = changeEmailSchema.safeParse({
    currentPassword: 'current-password',
    newEmail: 'NEW@EXAMPLE.COM',
  });
  assert.equal(parsed.success, true);
  if (parsed.success) assert.equal(parsed.data.newEmail, 'new@example.com');
});
