'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { ApiClientError, apiRequest } from '@/lib/api-client';

export function VerifyEmailForm({ token }: { token: string }) {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function verify() {
    setError('');
    setSubmitting(true);
    try {
      const result = await apiRequest<{ message: string }>('/api/auth/verify-email', {
        method: 'POST',
        body: JSON.stringify({ token }),
      });
      setMessage(result.message);
    } catch (cause) {
      setError(cause instanceof ApiClientError ? cause.message : 'Unable to verify this email address.');
    } finally {
      setSubmitting(false);
    }
  }

  if (!token) {
    return <p className="text-sm text-rose-700" role="alert">This verification link is invalid or incomplete.</p>;
  }

  return (
    <div className="space-y-4 text-center">
      <p className="text-sm text-slate-600">Confirm this email address as your new login email.</p>
      {error && <p className="text-sm text-rose-700" role="alert">{error}</p>}
      {message ? (
        <>
          <p className="text-sm text-emerald-700" role="status">{message}</p>
          <Link href="/login" className="inline-block text-xs font-semibold text-emerald-700 hover:underline">Go to sign in</Link>
        </>
      ) : (
        <Button type="button" className="w-full" disabled={submitting} onClick={verify}>
          {submitting ? 'Verifying…' : 'Confirm new email'}
        </Button>
      )}
    </div>
  );
}
