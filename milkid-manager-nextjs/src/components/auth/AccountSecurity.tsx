'use client';

import { AlertCircle, CheckCircle2, KeyRound, Mail, RefreshCw, Send, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { ApiClientError, apiRequest } from '@/lib/api-client';

interface EmailStatus {
  ready: boolean;
  missing: string[];
  checkedAt: string;
  pendingEmail: string | null;
}

function errorMessage(error: unknown): string {
  return error instanceof ApiClientError ? error.message : 'Unable to complete the request.';
}

export function AccountSecurity({ email }: { email: string }) {
  const [emailStatus, setEmailStatus] = useState<EmailStatus | null>(null);
  const [statusError, setStatusError] = useState('');
  const [refreshingStatus, setRefreshingStatus] = useState(false);
  const [testEmailMessage, setTestEmailMessage] = useState('');
  const [testEmailError, setTestEmailError] = useState('');
  const [testEmailSubmitting, setTestEmailSubmitting] = useState(false);
  const [emailMessage, setEmailMessage] = useState('');
  const [emailError, setEmailError] = useState('');
  const [emailSubmitting, setEmailSubmitting] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordSubmitting, setPasswordSubmitting] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const passwordChecks = [
    { label: 'At least 10 characters', met: newPassword.length >= 10 },
    { label: 'One uppercase letter', met: /[A-Z]/.test(newPassword) },
    { label: 'One lowercase letter', met: /[a-z]/.test(newPassword) },
    { label: 'One number', met: /[0-9]/.test(newPassword) },
  ];
  const passwordMeetsRequirements = passwordChecks.every(check => check.met);

  async function sendTestEmail() {
    setTestEmailMessage('');
    setTestEmailError('');
    setTestEmailSubmitting(true);
    try {
      const result = await apiRequest<{ message: string; submittedAt: string }>('/api/auth/test-email', {
        method: 'POST',
      });
      setTestEmailMessage(
        `${result.message} Check ${email} and its spam folder. Submitted at ${new Date(result.submittedAt).toLocaleTimeString()}.`,
      );
    } catch (error) {
      setTestEmailError(errorMessage(error));
    } finally {
      setTestEmailSubmitting(false);
    }
  }

  const refreshEmailStatus = useCallback(async () => {
    setRefreshingStatus(true);
    setStatusError('');
    try {
      const result = await apiRequest<EmailStatus>('/api/auth/email-status', {
        cache: 'no-store',
      });
      setEmailStatus(result);
    } catch (error) {
      setStatusError(errorMessage(error));
    } finally {
      setRefreshingStatus(false);
    }
  }, []);

  useEffect(() => {
    void refreshEmailStatus();
    const intervalId = window.setInterval(() => void refreshEmailStatus(), 30_000);
    const handleFocus = () => void refreshEmailStatus();
    window.addEventListener('focus', handleFocus);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleFocus);
    };
  }, [refreshEmailStatus]);

  async function changeEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEmailMessage('');
    setEmailError('');
    setEmailSubmitting(true);
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      const result = await apiRequest<{ message: string }>('/api/auth/change-email', {
        method: 'POST',
        body: JSON.stringify({
          newEmail: form.get('newEmail'),
          currentPassword: form.get('emailCurrentPassword'),
        }),
      });
      setEmailMessage(result.message);
      formElement.reset();
      await refreshEmailStatus();
    } catch (error) {
      setEmailError(errorMessage(error));
    } finally {
      setEmailSubmitting(false);
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordMessage('');
    setPasswordError('');
    if (newPassword !== confirmPassword) {
      setPasswordError('The new passwords do not match.');
      return;
    }
    setPasswordSubmitting(true);
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      const result = await apiRequest<{ message: string }>('/api/auth/change-password', {
        method: 'PUT',
        body: JSON.stringify({
          currentPassword: form.get('passwordCurrentPassword'),
          newPassword: form.get('newPassword'),
        }),
      });
      setPasswordMessage(result.message);
      formElement.reset();
      setNewPassword('');
      setConfirmPassword('');
    } catch (error) {
      setPasswordError(errorMessage(error));
    } finally {
      setPasswordSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5 p-4 pb-8 md:p-6">
      <header className="rounded-2xl bg-gradient-to-br from-emerald-800 to-emerald-700 p-5 text-white shadow-sm md:p-7">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-white/10 p-2.5">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-100">Administrator</p>
            <h1 className="mt-1 text-xl font-bold md:text-2xl">Account security</h1>
            <p className="mt-1 max-w-xl text-sm text-emerald-50">
              Update your sign-in details. Email changes are confirmed through your inbox; password updates take effect immediately.
            </p>
          </div>
        </div>
      </header>

      <section
        className={`rounded-2xl border p-4 shadow-xs md:p-5 ${
          emailStatus?.ready
            ? 'border-emerald-200 bg-emerald-50'
            : emailStatus
              ? 'border-amber-200 bg-amber-50'
              : 'border-stone-200 bg-stone-50'
        }`}
        aria-live="polite"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            {emailStatus?.ready ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
            ) : emailStatus ? (
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
            ) : (
              <RefreshCw className="mt-0.5 h-5 w-5 shrink-0 animate-spin text-slate-500" aria-hidden="true" />
            )}
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {emailStatus
                  ? emailStatus.ready
                    ? 'Account email is ready'
                    : 'Account email needs setup'
                  : statusError
                    ? 'Email status unavailable'
                    : 'Checking email setup'}
              </h2>
              <p className="mt-1 text-xs leading-5 text-slate-700">
                {emailStatus?.ready
                  ? 'The server has the settings needed to submit verification and password-reset emails.'
                  : emailStatus
                    ? `Add ${emailStatus.missing.join(', ')} to the server environment, then refresh this check.`
                    : statusError || 'Checking server configuration…'}
              </p>
              {emailStatus?.pendingEmail && (
                <p className="mt-2 text-xs font-semibold text-amber-900">
                  Confirmation pending for {emailStatus.pendingEmail}. The current login email stays active until confirmed.
                </p>
              )}
              {emailStatus && (
                <p className="mt-2 text-[11px] text-slate-600">
                  Configuration checked {new Date(emailStatus.checkedAt).toLocaleTimeString()} · refreshes every 30 seconds.
                  This checks setup only; successful email submission is confirmed when you request a link.
                </p>
              )}
              {statusError && emailStatus && (
                <p className="mt-1 text-xs text-rose-700" role="alert">{statusError}</p>
              )}
              {testEmailError && (
                <p className="mt-2 text-xs font-medium text-rose-800" role="alert">{testEmailError}</p>
              )}
              {testEmailMessage && (
                <p className="mt-2 text-xs font-medium text-emerald-800" role="status">{testEmailMessage}</p>
              )}
            </div>
          </div>
          <Button
            type="button"
            variant="secondary"
            className="shrink-0 bg-white px-3 py-1.5 text-xs"
            disabled={refreshingStatus}
            onClick={() => void refreshEmailStatus()}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshingStatus ? 'animate-spin' : ''}`} aria-hidden="true" />
            {refreshingStatus ? 'Checking…' : 'Refresh'}
          </Button>
        </div>
        {emailStatus && !emailStatus.ready ? (
          <p className="mt-3 border-t border-amber-200 pt-3 text-xs text-slate-700">
            Email services use Resend. Set the required variables in your hosting dashboard, redeploy the server, then refresh this check. Never paste API keys into the website.
          </p>
        ) : null}
        {emailStatus?.ready && (
          <div className="mt-3 border-t border-emerald-200 pt-3">
            <Button
              type="button"
              variant="secondary"
              className="bg-white"
              disabled={testEmailSubmitting}
              onClick={() => void sendTestEmail()}
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              {testEmailSubmitting ? 'Sending test…' : `Send test email to ${email}`}
            </Button>
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs md:p-6">
        <div className="mb-4 flex items-start gap-3">
          <div className="rounded-xl bg-emerald-50 p-2 text-emerald-800">
            <Mail className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Change login email</h2>
            <p className="mt-1 text-sm text-slate-600">Current login: <span className="font-semibold text-slate-800">{email}</span></p>
          </div>
        </div>
        <ol className="mb-5 grid gap-2 rounded-xl bg-stone-50 p-3 text-xs leading-5 text-slate-600 sm:grid-cols-2">
          <li><span className="font-bold text-emerald-800">1.</span> Enter the new address and your current password.</li>
          <li><span className="font-bold text-emerald-800">2.</span> Confirm the link sent to that inbox within 30 minutes.</li>
        </ol>
        <form onSubmit={changeEmail} className="space-y-4">
          <FormField id="new-email" label="New email address">
            <Input id="new-email" name="newEmail" type="email" autoComplete="email" placeholder="name@example.com" required />
          </FormField>
          <FormField id="email-current-password" label="Current password">
            <Input
              id="email-current-password"
              name="emailCurrentPassword"
              type="password"
              autoComplete="current-password"
              required
            />
          </FormField>
          {emailError && <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800" role="alert">{emailError}</p>}
          {emailMessage && <p className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800" role="status">{emailMessage} Check your inbox and spam folder.</p>}
          <Button type="submit" disabled={emailSubmitting || !emailStatus?.ready}>
            <Mail className="h-4 w-4" aria-hidden="true" />
            {emailSubmitting ? 'Sending confirmation…' : 'Send confirmation email'}
          </Button>
        </form>
      </section>

      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs md:p-6">
        <div className="mb-4 flex items-start gap-3">
          <div className="rounded-xl bg-sky-50 p-2 text-sky-800">
            <KeyRound className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Change password</h2>
            <p className="mt-1 text-sm text-slate-600">Your new password takes effect as soon as it is saved.</p>
          </div>
        </div>
        <form onSubmit={changePassword} className="space-y-4">
          <FormField id="password-current-password" label="Current password">
            <Input
              id="password-current-password"
              name="passwordCurrentPassword"
              type="password"
              autoComplete="current-password"
              required
            />
          </FormField>
          <FormField id="new-password" label="New password">
            <Input
              id="new-password"
              name="newPassword"
              type="password"
              autoComplete="new-password"
              minLength={10}
              value={newPassword}
              onChange={event => setNewPassword(event.target.value)}
              required
            />
          </FormField>
          <FormField id="confirm-password" label="Confirm new password">
            <Input
              id="confirm-password"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={event => setConfirmPassword(event.target.value)}
              required
            />
          </FormField>
          <ul className="grid gap-1 text-xs text-slate-600 sm:grid-cols-2" aria-label="Password requirements">
            {passwordChecks.map(check => (
              <li key={check.label} className={check.met ? 'text-emerald-700' : ''}>
                {check.met ? '✓' : '•'} {check.label}
              </li>
            ))}
          </ul>
          {passwordError && <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800" role="alert">{passwordError}</p>}
          {passwordMessage && <p className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800" role="status">{passwordMessage}</p>}
          {confirmPassword && confirmPassword !== newPassword && (
            <p className="text-xs text-rose-700" role="status">The new passwords do not match.</p>
          )}
          <Button
            type="submit"
            disabled={
              passwordSubmitting ||
              !passwordMeetsRequirements ||
              newPassword !== confirmPassword
            }
          >
            {passwordSubmitting ? 'Updating password…' : 'Save new password'}
          </Button>
        </form>
      </section>
    </div>
  );
}
