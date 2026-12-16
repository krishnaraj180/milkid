import { createHash } from 'node:crypto';
import type { NextRequest } from 'next/server';
import { AppError, handleApiError } from '@/lib/api-errors';
import { apiSuccess } from '@/lib/api-response';
import { connectToDatabase } from '@/lib/db';
import { User } from '@/models/User';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    await connectToDatabase();

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new AppError(400, 'BAD_REQUEST', 'Invalid JSON payload');
    }
    if (
      typeof body !== 'object' ||
      body === null ||
      !('token' in body) ||
      typeof body.token !== 'string' ||
      body.token.length < 1
    ) {
      throw new AppError(422, 'VALIDATION_ERROR', 'A valid verification token is required');
    }

    const tokenHash = createHash('sha256').update(body.token).digest('hex');
    const user = await User.findOne({
      emailVerificationTokenHash: tokenHash,
      emailVerificationExpiresAt: { $gt: new Date() },
    }).select('+emailVerificationTokenHash +emailVerificationExpiresAt');
    if (!user?.pendingEmail) {
      throw new AppError(400, 'INVALID_TOKEN', 'This verification link is invalid or expired');
    }
    if (await User.exists({ email: user.pendingEmail, _id: { $ne: user._id } })) {
      throw new AppError(409, 'EMAIL_IN_USE', 'That email address is no longer available');
    }

    user.email = user.pendingEmail;
    user.pendingEmail = undefined;
    user.emailVerificationTokenHash = undefined;
    user.emailVerificationExpiresAt = undefined;
    await user.save();
    return apiSuccess({ message: 'Login email updated successfully' });
  } catch (err) {
    return handleApiError(err);
  }
}
