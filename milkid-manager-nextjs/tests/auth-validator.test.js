import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changeEmailSchema, loginSchema, strongPasswordSchema } from '../src/validators/auth.validator.ts';

test('credential validation enforces password strength and normalizes new email addresses', () => {
  assert.equal(strongPasswordSchema.safeParse('StrongPass123').success, true);
  assert.equal(strongPasswordSchema.safeParse('short').success, false);

  const parsed = changeEmailSchema.safeParse({
    currentPassword: 'current-password',
    newEmail: 'NEW@EXAMPLE.COM',
  });

  test('login validation rejects malformed emails and missing passwords', () => {
    assert.equal(loginSchema.safeParse({ email: 'not-an-email', password: 'pass' }).success, false);
    assert.equal(loginSchema.safeParse({ email: 'admin@example.com', password: '' }).success, false);
    assert.equal(loginSchema.safeParse({ email: 'ADMIN@example.com', password: 'pass' }).success, true);
  });
  assert.equal(parsed.success, true);
  if (parsed.success) assert.equal(parsed.data.newEmail, 'new@example.com');
});
