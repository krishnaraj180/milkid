import { createHash, randomBytes } from 'node:crypto';
import type { NextRequest } from 'next/server';
import { AppError, handleApiError } from '@/lib/api-errors';
import { apiSuccess } from '@/lib/api-response';
import { checkRateLimit } from '@/lib/rate-limit';
import { connectToDatabase } from '@/lib/db';
import { User } from '@/models/User';
import { getAuthEmailBaseUrl, sendAuthEmail } from '@/services/auth-email.service';
import { requestPasswordResetSchema } from '@/validators/auth.validator';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    const baseUrl = getAuthEmailBaseUrl();
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    const rate = checkRateLimit(`password-reset:${ip}`, 5);
    if (!rate.allowed) {
      throw new AppError(429, 'TOO_MANY_REQUESTS', 'Too many requests. Please try again later.');
    }

    await connectToDatabase();
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new AppError(400, 'BAD_REQUEST', 'Invalid JSON payload');
    }
    const { email } = requestPasswordResetSchema.parse(body);
    const user = await User.findOne({ email, isActive: true, role: 'admin' });
    if (user) {
      const token = randomBytes(32).toString('hex');
      user.passwordResetTokenHash = createHash('sha256').update(token).digest('hex');
      user.passwordResetExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
      await user.save();

      const resetUrl = new URL('/reset-password', baseUrl);
      resetUrl.searchParams.set('token', token);
      await sendAuthEmail({
        to: email,
        subject: 'Reset your Milkid Manager password',
        text: `Use this link within 30 minutes to choose a new password:\n\n${resetUrl.toString()}\n\nIf you did not request a reset, you can ignore this message.`,
      });
    }

    return apiSuccess({
      message: 'If an active account uses that email, a password reset link will be sent.',
    });
  } catch (err) {
    return handleApiError(err);
  }
}
