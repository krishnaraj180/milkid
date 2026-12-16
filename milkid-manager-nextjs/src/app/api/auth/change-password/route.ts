import bcrypt from 'bcryptjs';
import { NextRequest } from 'next/server';
import { AppError, handleApiError } from '@/lib/api-errors';
import { apiSuccess } from '@/lib/api-response';
import { connectToDatabase } from '@/lib/db';
import { checkRateLimit } from '@/lib/rate-limit';
import { requireAdmin } from '@/lib/require-admin';
import { User } from '@/models/User';
import { changePasswordSchema } from '@/validators/auth.validator';

export const runtime = 'nodejs';

export async function PUT(request: NextRequest) {
  try {
    const admin = await requireAdmin();
    const rate = checkRateLimit(`change-password:${admin.id}`, 10);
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

    const input = changePasswordSchema.parse(body);
    const user = await User.findById(admin.id).select('+passwordHash');
    if (!user || !(await bcrypt.compare(input.currentPassword, user.passwordHash))) {
      throw new AppError(403, 'INVALID_CREDENTIALS', 'Current password is incorrect');
    }
    if (await bcrypt.compare(input.newPassword, user.passwordHash)) {
      throw new AppError(422, 'PASSWORD_UNCHANGED', 'Choose a password different from your current one');
    }

    user.passwordHash = await bcrypt.hash(input.newPassword, 12);
    await user.save();
    return apiSuccess({ message: 'Password updated successfully' });
  } catch (err) {
    return handleApiError(err);
  }
}
