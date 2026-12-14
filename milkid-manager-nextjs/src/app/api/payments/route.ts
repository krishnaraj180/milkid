import type { NextRequest } from 'next/server';
import { AppError, handleApiError } from '@/lib/api-errors';
import { apiSuccess } from '@/lib/api-response';
import { computeCustomerMonthlyBilling } from '@/lib/calculations/billing';
import { connectToDatabase } from '@/lib/db';
import { requireAdmin } from '@/lib/require-admin';
import { Customer } from '@/models/Customer';
import { Delivery } from '@/models/Delivery';
import { Payment } from '@/models/Payment';
import {
  createPaymentApiSchema,
  paymentQuerySchema,
} from '@/validators/payment.validator';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
    await connectToDatabase();

    const params = Object.fromEntries(request.nextUrl.searchParams.entries());
    const query = paymentQuerySchema.parse(params);

    const filter: Record<string, unknown> = {};
    if (query.customerId) filter.customerId = query.customerId;
    if (query.month) filter.billingMonth = query.month;
    if (query.paymentMethod) filter.paymentMethod = query.paymentMethod;
    if (query.status) filter.status = query.status;

    const skip = (query.page - 1) * query.limit;
    const [items, total] = await Promise.all([
      Payment.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(query.limit)
        .lean(),
      Payment.countDocuments(filter),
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

    const input = createPaymentApiSchema.parse(body);

    const existing = await Payment.findOne({ idempotencyKey: input.idempotencyKey }).lean();
    if (existing) {
      const samePayload =
        String(existing.customerId) === input.customerId &&
        existing.billingMonth === input.billingMonth &&
        existing.amountPaise === input.amountPaise;
      if (!samePayload) {
        throw new AppError(
          409,
          'IDEMPOTENCY_CONFLICT',
          'Idempotency key already used with different payment details',
        );
      }
      return apiSuccess({ payment: existing, duplicate: true });
    }

    const customer = await Customer.findById(input.customerId).lean();
    if (!customer) {
      throw new AppError(404, 'NOT_FOUND', 'Customer not found');
    }

    const [deliveries, existingPayments] = await Promise.all([
      Delivery.find({
        customerId: customer._id,
        deliveryDate: { $regex: `^${input.billingMonth}-` },
        status: 'delivered',
      })
        .select('quantityMl amountPaise status')
        .lean(),
      Payment.find({
        customerId: customer._id,
        billingMonth: input.billingMonth,
        status: 'recorded',
      })
        .select('amountPaise status')
        .lean(),
    ]);

    const currentBilling = computeCustomerMonthlyBilling(deliveries, existingPayments);
    if (input.amountPaise > currentBilling.outstandingPaise && !input.confirmOverpayment) {
      throw new AppError(
        422,
        'OVERPAYMENT_CONFIRMATION_REQUIRED',
        'Payment exceeds outstanding balance. Confirm overpayment to record as credit.',
      );
    }

    const payment = await Payment.create({
      customerId: customer._id,
      amountPaise: input.amountPaise,
      billingMonth: input.billingMonth,
      paymentDate: input.paymentDate,
      paymentMethod: input.paymentMethod,
      referenceNumber: input.referenceNumber,
      notes: input.notes,
      recordedBy: admin.id,
      idempotencyKey: input.idempotencyKey,
      status: 'recorded',
    });

    const updatedBilling = computeCustomerMonthlyBilling(deliveries, [
      ...existingPayments,
      { amountPaise: payment.amountPaise, status: 'recorded' },
    ]);

    return apiSuccess({ payment, billing: updatedBilling }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
