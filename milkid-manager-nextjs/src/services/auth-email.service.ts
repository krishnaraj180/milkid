import { AppError } from '@/lib/api-errors';
import { getEnv } from '@/lib/env';

export function getAuthEmailStatus() {
  const { AUTH_URL, RESEND_API_KEY, EMAIL_FROM } = getEnv();
  const missing = [
    !AUTH_URL ? 'AUTH_URL' : null,
    !RESEND_API_KEY ? 'RESEND_API_KEY' : null,
    !EMAIL_FROM ? 'EMAIL_FROM' : null,
  ].filter((key): key is string => key !== null);

  return {
    ready: missing.length === 0,
    missing,
    checkedAt: new Date().toISOString(),
  };
}

export function getAuthEmailBaseUrl(): string {
  const { AUTH_URL, RESEND_API_KEY, EMAIL_FROM } = getEnv();
  if (!AUTH_URL) {
    throw new AppError(503, 'EMAIL_NOT_CONFIGURED', 'Set AUTH_URL to enable account emails');
  }
  if (!RESEND_API_KEY || !EMAIL_FROM) {
    throw new AppError(
      503,
      'EMAIL_NOT_CONFIGURED',
      'Set RESEND_API_KEY and EMAIL_FROM to enable account emails',
    );
  }
  return AUTH_URL;
}

export async function sendAuthEmail(params: {
  to: string;
  subject: string;
  text: string;
}): Promise<void> {
  const { RESEND_API_KEY, EMAIL_FROM } = getEnv();
  if (!RESEND_API_KEY || !EMAIL_FROM) {
    throw new AppError(
      503,
      'EMAIL_NOT_CONFIGURED',
      'Set RESEND_API_KEY and EMAIL_FROM to enable account emails',
    );
  }

  let response: Response;
  try {
    response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: EMAIL_FROM,
        to: [params.to],
        subject: params.subject,
        text: params.text,
      }),
    });
  } catch {
    throw new AppError(502, 'EMAIL_DELIVERY_FAILED', 'Unable to reach the email provider');
  }

  if (!response.ok) {
    console.error('[auth-email] Provider rejected email:', response.status);
    const reason =
      response.status === 401 || response.status === 403
        ? 'Check that RESEND_API_KEY is valid and permitted to send email.'
        : response.status === 422
          ? 'Check that EMAIL_FROM is a verified sender and the recipient address is valid.'
          : `The email provider rejected the request (HTTP ${response.status}).`;
    throw new AppError(502, 'EMAIL_DELIVERY_FAILED', reason);
  }
}
