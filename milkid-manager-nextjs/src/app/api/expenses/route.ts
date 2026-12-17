import type { NextRequest } from 'next/server';
import { createExpenseSchema } from '@/lib/ai/receipts/schemas';
import { AppError, handleApiError } from '@/lib/api-errors';
import { apiSuccess } from '@/lib/api-response';
import { connectToDatabase } from '@/lib/db';
import { matchesExpenseIdempotency } from '@/lib/idempotency';
import { requireAdmin } from '@/lib/require-admin';
import { Expense } from '@/models/Expense';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await requireAdmin();
    await connectToDatabase();

    const items = await Expense.find({}).sort({ receiptDate: -1, createdAt: -1 }).limit(30).lean();
    return apiSuccess({ items });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdmin();
    await connectToDatabase();

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new AppError(400, 'BAD_REQUEST', 'Invalid JSON payload');
    }

    const input = createExpenseSchema.parse(body);

    const existing = await Expense.findOne({ idempotencyKey: input.idempotencyKey }).lean();
    if (existing) {
      if (!matchesExpenseIdempotency(existing, input)) {
        throw new AppError(
          409,
          'IDEMPOTENCY_CONFLICT',
          'Idempotency key already used with different expense details',
        );
      }
      return apiSuccess({ expense: existing, duplicate: true });
    }

    const expense = await Expense.create({
      ...input,
      recordedBy: admin.id,
    });

    return apiSuccess({ expense }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
