import bcrypt from 'bcryptjs';
import { createHash } from 'node:crypto';
import type { NextRequest } from 'next/server';
import { AppError, handleApiError } from '@/lib/api-errors';
import { apiSuccess } from '@/lib/api-response';
import { connectToDatabase } from '@/lib/db';
import { checkRateLimit } from '@/lib/rate-limit';
import { User } from '@/models/User';
import { completePasswordResetSchema } from '@/validators/auth.validator';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    const rate = checkRateLimit(`password-reset-complete:${ip}`, 10);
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
    const input = completePasswordResetSchema.parse(body);
    const tokenHash = createHash('sha256').update(input.token).digest('hex');
    const user = await User.findOne({
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: { $gt: new Date() },
      isActive: true,
      role: 'admin',
    }).select('+passwordHash +passwordResetTokenHash +passwordResetExpiresAt');
    if (!user) {
      throw new AppError(400, 'INVALID_TOKEN', 'This password reset link is invalid or expired');
    }

    user.passwordHash = await bcrypt.hash(input.newPassword, 12);
    user.passwordResetTokenHash = undefined;
    user.passwordResetExpiresAt = undefined;
    await user.save();
    return apiSuccess({ message: 'Password reset successfully. You can now sign in.' });
  } catch (err) {
    return handleApiError(err);
  }
}
