import type { NextRequest } from 'next/server';
import { AppError, handleApiError } from '@/lib/api-errors';
import { apiSuccess } from '@/lib/api-response';
import { connectToDatabase } from '@/lib/db';
import { requireAdmin } from '@/lib/require-admin';
import { Payment } from '@/models/Payment';
import { objectIdSchema } from '@/validators/customer.validator';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    await requireAdmin();
    await connectToDatabase();

    const { id } = await context.params;
    const parsedId = objectIdSchema.safeParse(id);
    if (!parsedId.success) {
      throw new AppError(400, 'INVALID_ID', 'Invalid payment ID');
    }

    const payment = await Payment.findById(parsedId.data).lean();
    if (!payment) {
      throw new AppError(404, 'NOT_FOUND', 'Payment not found');
    }

    return apiSuccess({ payment });
  } catch (err) {
    return handleApiError(err);
  }
}
