import { Suspense } from 'react';
import { LoginForm } from '@/components/auth/LoginForm';

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f8faf8] p-4">
      <div className="w-full max-w-sm rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <img
            src="/milkid-logo.png"
            alt="Milkid logo"
            className="mb-3 h-16 w-16 rounded-2xl object-cover object-center ring-1 ring-stone-200"
          />
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Milkid Manager
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Administrator Sign In
          </p>
        </div>
        <Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-stone-100" />}>
          <LoginForm />
        </Suspense>
      </div>
    </div>
  );
}
