'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { ApiClientError, apiRequest } from '@/lib/api-client';

export function CompletePasswordResetForm({ token }: { token: string }) {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage('');
    setError('');
    setSubmitting(true);
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      const result = await apiRequest<{ message: string }>('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, newPassword: form.get('newPassword') }),
      });
      setMessage(result.message);
      formElement.reset();
    } catch (cause) {
      setError(cause instanceof ApiClientError ? cause.message : 'Unable to reset the password.');
    } finally {
      setSubmitting(false);
    }
  }

  if (!token) {
    return <p className="text-sm text-rose-700" role="alert">This reset link is invalid or incomplete.</p>;
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="text-sm text-slate-600">Choose a new password with at least 10 characters, including uppercase and lowercase letters and a number.</p>
      <FormField id="reset-new-password" label="New password">
        <Input id="reset-new-password" name="newPassword" type="password" autoComplete="new-password" minLength={10} required />
      </FormField>
      {error && <p className="text-sm text-rose-700" role="alert">{error}</p>}
      {message && <p className="text-sm text-emerald-700" role="status">{message}</p>}
      <Button type="submit" className="w-full" disabled={submitting}>
        {submitting ? 'Updating…' : 'Set new password'}
      </Button>
      {message && <div className="text-center"><Link href="/login" className="text-xs font-semibold text-emerald-700 hover:underline">Go to sign in</Link></div>}
    </form>
  );
}
