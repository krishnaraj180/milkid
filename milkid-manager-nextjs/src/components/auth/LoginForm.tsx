'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { signIn } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import Link from 'next/link';
import { loginSchema, type LoginInput } from '@/validators/auth.validator';

function getSafeCallbackUrl(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/login')) {
    return '/today';
  }
  return raw;
}

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  async function onSubmit(values: LoginInput) {
    setServerError('');
    const result = await signIn('credentials', {
      email: values.email,
      password: values.password,
      redirect: false,
    });

    if (!result || result.error) {
      try {
        const health = await fetch('/api/health', { cache: 'no-store' });
        if (!health.ok) {
          setServerError('Database unavailable. Please try again later.');
          return;
        }
      } catch {
        setServerError('Unable to reach the server. Please try again.');
        return;
      }
      setServerError('Invalid email or password.');
      return;
    }

    const target = getSafeCallbackUrl(searchParams.get('callbackUrl'));
    router.push(target);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {serverError && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700"
        >
          {serverError}
        </div>
      )}

      <FormField id="login-email" label="Administrator Email" error={errors.email?.message}>
        <Input
          id="login-email"
          type="email"
          autoComplete="email"
          placeholder="Enter administrator email"
          {...register('email')}
        />
      </FormField>

      <FormField id="login-password" label="Password" error={errors.password?.message}>
        <div className="relative">
          <Input
            id="login-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            placeholder="Enter your password"
            className="pr-10"
            {...register('password')}
          />
          <button
            type="button"
            onClick={() => setShowPassword(prev => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-500 hover:bg-stone-100 hover:text-slate-800"
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </FormField>

      <Button type="submit" disabled={isSubmitting} className="w-full py-2.5">
        <Lock className="h-4 w-4" />
        {isSubmitting ? 'Signing in…' : 'Sign in'}
      </Button>
      <div className="text-center">
        <Link href="/forgot-password" className="text-xs font-semibold text-emerald-700 hover:underline">
          Forgot password?
        </Link>
      </div>
    </form>
  );
}
