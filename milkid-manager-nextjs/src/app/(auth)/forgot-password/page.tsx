import { PasswordResetRequestForm } from '@/components/auth/PasswordResetRequestForm';

export default function ForgotPasswordPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f8faf8] p-4">
      <div className="w-full max-w-sm rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
        <h1 className="mb-5 text-center text-xl font-bold text-slate-900">Reset password</h1>
        <PasswordResetRequestForm />
      </div>
    </div>
  );
}
