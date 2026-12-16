'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { ApiClientError, apiRequest } from '@/lib/api-client';

export function PasswordResetRequestForm() {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage('');
    setError('');
    setSubmitting(true);
    const form = new FormData(event.currentTarget);
    try {
      const result = await apiRequest<{ message: string }>('/api/auth/request-password-reset', {
        method: 'POST',
        body: JSON.stringify({ email: form.get('email') }),
      });
      setMessage(result.message);
    } catch (cause) {
      setError(cause instanceof ApiClientError ? cause.message : 'Unable to send the reset email.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="text-sm text-slate-600">Enter your login email and we’ll send a password reset link if an account matches.</p>
      <FormField id="reset-request-email" label="Administrator email">
        <Input id="reset-request-email" name="email" type="email" autoComplete="email" required />
      </FormField>
      {error && <p className="text-sm text-rose-700" role="alert">{error}</p>}
      {message && <p className="text-sm text-emerald-700" role="status">{message}</p>}
      <Button type="submit" className="w-full" disabled={submitting}>
        {submitting ? 'Sending…' : 'Send reset link'}
      </Button>
      <div className="text-center">
        <Link href="/login" className="text-xs font-semibold text-emerald-700 hover:underline">Back to sign in</Link>
      </div>
    </form>
  );
}
