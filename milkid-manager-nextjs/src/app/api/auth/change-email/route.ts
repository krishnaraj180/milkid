import bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import type { NextRequest } from 'next/server';
import { AppError, handleApiError } from '@/lib/api-errors';
import { apiSuccess } from '@/lib/api-response';
import { connectToDatabase } from '@/lib/db';
import { checkRateLimit } from '@/lib/rate-limit';
import { requireAdmin } from '@/lib/require-admin';
import { User } from '@/models/User';
import { sendAuthEmail, getAuthEmailBaseUrl } from '@/services/auth-email.service';
import { changeEmailSchema } from '@/validators/auth.validator';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdmin();
    const rate = checkRateLimit(`change-email:${admin.id}`, 5);
    if (!rate.allowed) {
      throw new AppError(429, 'TOO_MANY_REQUESTS', 'Too many attempts. Please try again later.');
    }
    await connectToDatabase();

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new AppError(400, 'BAD_REQUEST', 'Invalid JSON payload');
    }

    const input = changeEmailSchema.parse(body);
    const baseUrl = getAuthEmailBaseUrl();
    const user = await User.findById(admin.id).select('+passwordHash');
    if (!user || !(await bcrypt.compare(input.currentPassword, user.passwordHash))) {
      throw new AppError(403, 'INVALID_CREDENTIALS', 'Current password is incorrect');
    }
    if (input.newEmail === user.email) {
      throw new AppError(422, 'EMAIL_UNCHANGED', 'This is already your login email');
    }
    if (await User.exists({ email: input.newEmail, _id: { $ne: user._id } })) {
      throw new AppError(409, 'EMAIL_IN_USE', 'That email address is already in use');
    }

    const token = randomBytes(32).toString('hex');
    user.pendingEmail = input.newEmail;
    user.emailVerificationTokenHash = createHash('sha256').update(token).digest('hex');
    user.emailVerificationExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();

    const verifyUrl = new URL('/verify-email', baseUrl);
    verifyUrl.searchParams.set('token', token);
    await sendAuthEmail({
      to: input.newEmail,
      subject: 'Confirm your Milkid Manager login email',
      text: `Use this link within 30 minutes to confirm your new login email:\n\n${verifyUrl.toString()}\n\nIf you did not request this change, you can ignore this message.`,
    });

    return apiSuccess({ message: 'The email provider accepted the verification message.' });
  } catch (err) {
    return handleApiError(err);
  }
}
