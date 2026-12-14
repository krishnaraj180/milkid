import type { NextRequest } from 'next/server';
import { AppError, handleApiError } from '@/lib/api-errors';
import { apiSuccess } from '@/lib/api-response';
import { connectToDatabase } from '@/lib/db';
import { requireAdmin } from '@/lib/require-admin';
import { Payment } from '@/models/Payment';
import { objectIdSchema } from '@/validators/customer.validator';
import { reversePaymentSchema } from '@/validators/payment.validator';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const admin = await requireAdmin();
    await connectToDatabase();

    const { id } = await context.params;
    const parsedId = objectIdSchema.safeParse(id);
    if (!parsedId.success) {
      throw new AppError(400, 'INVALID_ID', 'Invalid payment ID');
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new AppError(400, 'BAD_REQUEST', 'Invalid JSON payload');
    }

    const { reason } = reversePaymentSchema.parse(body);

    const existing = await Payment.findById(parsedId.data);
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Payment not found');
    }
    if (existing.status === 'reversed') {
      throw new AppError(409, 'ALREADY_REVERSED', 'Payment has already been reversed');
    }

    existing.status = 'reversed';
    existing.notes = existing.notes
      ? `${existing.notes} | Reversed by ${admin.email}: ${reason}`
      : `Reversed by ${admin.email}: ${reason}`;
    await existing.save();

    return apiSuccess({ payment: existing });
  } catch (err) {
    return handleApiError(err);
  }
}
