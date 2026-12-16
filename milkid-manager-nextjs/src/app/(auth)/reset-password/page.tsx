'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { CompletePasswordResetForm } from '@/components/auth/CompletePasswordResetForm';

function ResetPasswordContent() {
  const token = useSearchParams().get('token') ?? '';
  return (
    <div className="w-full max-w-sm rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
      <h1 className="mb-5 text-center text-xl font-bold text-slate-900">Choose a new password</h1>
      <CompletePasswordResetForm token={token} />
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f8faf8] p-4">
      <Suspense fallback={<div className="h-56 w-full max-w-sm animate-pulse rounded-2xl bg-stone-100" />}>
        <ResetPasswordContent />
      </Suspense>
    </div>
  );
}
