import mongoose from 'mongoose';
import type { NextRequest } from 'next/server';
import { AppError, handleApiError } from '@/lib/api-errors';
import { apiSuccess } from '@/lib/api-response';
import { BottleBalanceError, calculateBottleBalance } from '@/lib/calculations/bottles';
import { getBusinessDate } from '@/lib/date';
import { connectToDatabase } from '@/lib/db';
import { matchesBottleIdempotency } from '@/lib/idempotency';
import { requireAdmin } from '@/lib/require-admin';
import { BottleTransaction } from '@/models/BottleTransaction';
import { Customer } from '@/models/Customer';
import {
  bottleQuerySchema,
  createBottleTransactionSchema,
} from '@/validators/bottle.validator';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
    await connectToDatabase();

    const params = Object.fromEntries(request.nextUrl.searchParams.entries());
    const query = bottleQuerySchema.parse(params);

    const filter: Record<string, unknown> = {};
    if (query.customerId) filter.customerId = query.customerId;
    if (query.transactionType) filter.transactionType = query.transactionType;
    if (query.startDate || query.endDate) {
      const dateFilter: Record<string, string> = {};
      if (query.startDate) dateFilter.$gte = query.startDate;
      if (query.endDate) dateFilter.$lte = query.endDate;
      filter.transactionDate = dateFilter;
    }

    const skip = (query.page - 1) * query.limit;
    const [items, total] = await Promise.all([
      BottleTransaction.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(query.limit)
        .lean(),
      BottleTransaction.countDocuments(filter),
    ]);

    return apiSuccess({
      items,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    });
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

    const input = createBottleTransactionSchema.parse(body);

    const existingTx = await BottleTransaction.findOne({
      idempotencyKey: input.idempotencyKey,
    }).lean();

    if (existingTx) {
      if (!matchesBottleIdempotency(existingTx, input)) {
        throw new AppError(
          409,
          'IDEMPOTENCY_CONFLICT',
          'Idempotency key already used with a different payload',
        );
      }
      return apiSuccess({
        customerId: String(existingTx.customerId),
        transactionId: String(existingTx._id),
        balanceBefore: existingTx.balanceBefore,
        balanceAfter: existingTx.balanceAfter,
        transactionDate: existingTx.transactionDate,
        createdAt: existingTx.createdAt,
      });
    }

    const session = await mongoose.startSession();
    try {
      let result: {
        customerId: string;
        transactionId: string;
        balanceBefore: number;
        balanceAfter: number;
        transactionDate: string;
        createdAt: Date;
      } | null = null;

      await session.withTransaction(async () => {
        const customer = await Customer.findById(input.customerId).session(session);
        if (!customer) {
          throw new AppError(404, 'NOT_FOUND', 'Customer not found');
        }

        const balanceBefore = customer.bottleBalance || 0;
        let balanceAfter: number;
        try {
          balanceAfter = calculateBottleBalance(
            balanceBefore,
            input.quantity,
            input.transactionType === 'returned' ? 'returned' : 'issued',
          );
        } catch (error) {
          if (error instanceof BottleBalanceError) {
            throw new AppError(422, error.code, error.message);
          }
          throw error;
        }

        customer.bottleBalance = balanceAfter;
        await customer.save({ session });

        const transactionDate = getBusinessDate();
        const [tx] = await BottleTransaction.create(
          [
            {
              customerId: customer._id,
              transactionType: input.transactionType,
              quantity: input.quantity,
              balanceBefore,
              balanceAfter,
              transactionDate,
              reason: input.reason,
              recordedBy: admin.id,
              idempotencyKey: input.idempotencyKey,
            },
          ],
          { session },
        );

        result = {
          customerId: String(customer._id),
          transactionId: String(tx._id),
          balanceBefore,
          balanceAfter,
          transactionDate,
          createdAt: tx.createdAt,
        };
      });

      return apiSuccess(result, 201);
    } finally {
      await session.endSession();
    }
  } catch (err) {
    return handleApiError(err);
  }
}
