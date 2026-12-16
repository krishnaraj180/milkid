import { AppError, handleApiError } from '@/lib/api-errors';
import { apiSuccess } from '@/lib/api-response';
import { checkRateLimit } from '@/lib/rate-limit';
import { requireAdmin } from '@/lib/require-admin';
import { sendAuthEmail, getAuthEmailBaseUrl } from '@/services/auth-email.service';

export const runtime = 'nodejs';

export async function POST() {
  try {
    const admin = await requireAdmin();
    const rate = checkRateLimit(`test-auth-email:${admin.id}`, 3);
    if (!rate.allowed) {
      throw new AppError(429, 'TOO_MANY_REQUESTS', 'Too many test emails. Please try again later.');
    }

    getAuthEmailBaseUrl();
    const submittedAt = new Date();
    await sendAuthEmail({
      to: admin.email,
      subject: 'Milkid Manager email setup test',
      text: `This test email was submitted successfully at ${submittedAt.toISOString()}.\n\nIf you received it, account emails are reaching this inbox.`,
    });

    return apiSuccess({
      message: 'The email provider accepted the test message.',
      submittedAt: submittedAt.toISOString(),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
