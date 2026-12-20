import type { NextRequest } from 'next/server';
import { AppError, handleApiError } from '@/lib/api-errors';
import { apiSuccess } from '@/lib/api-response';
import { connectToDatabase } from '@/lib/db';
import { requireAdmin } from '@/lib/require-admin';
import { BottleTransaction } from '@/models/BottleTransaction';
import { Customer } from '@/models/Customer';
import { Delivery } from '@/models/Delivery';
import { Payment } from '@/models/Payment';
import {
  objectIdSchema,
  updateCustomerApiSchema,
} from '@/validators/customer.validator';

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
      throw new AppError(400, 'INVALID_ID', 'Invalid customer ID');
    }

    const customer = await Customer.findById(parsedId.data).lean();
    if (!customer) {
      throw new AppError(404, 'NOT_FOUND', 'Customer not found');
    }

    return apiSuccess({ customer });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    await requireAdmin();
    await connectToDatabase();

    const { id } = await context.params;
    const parsedId = objectIdSchema.safeParse(id);
    if (!parsedId.success) {
      throw new AppError(400, 'INVALID_ID', 'Invalid customer ID');
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new AppError(400, 'BAD_REQUEST', 'Invalid JSON payload');
    }

    const updates = updateCustomerApiSchema.parse(body);
    const updateDoc: Record<string, unknown> = { ...updates };
    if (updates.phone === '') {
      updateDoc.phone = undefined;
    }

    const customer = await Customer.findByIdAndUpdate(
      parsedId.data,
      { $set: updateDoc },
      { new: true, runValidators: true },
    ).lean();

    if (!customer) {
      throw new AppError(404, 'NOT_FOUND', 'Customer not found');
    }

    return apiSuccess({ customer });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    await requireAdmin();
    await connectToDatabase();

    const { id } = await context.params;
    const parsedId = objectIdSchema.safeParse(id);
    if (!parsedId.success) {
      throw new AppError(400, 'INVALID_ID', 'Invalid customer ID');
    }

    if (request.nextUrl.searchParams.get('permanent') === 'true') {
      const customer = await Customer.findById(parsedId.data).lean();
      if (!customer) {
        throw new AppError(404, 'NOT_FOUND', 'Customer not found');
      }

      // Keep permanent deletion consistent by removing records owned by the customer too.
      await Promise.all([
        Delivery.deleteMany({ customerId: parsedId.data }),
        Payment.deleteMany({ customerId: parsedId.data }),
        BottleTransaction.deleteMany({ customerId: parsedId.data }),
      ]);
      await Customer.deleteOne({ _id: parsedId.data });

      return apiSuccess({ customer, deleted: true });
    }

    const customer = await Customer.findByIdAndUpdate(
      parsedId.data,
      { $set: { isActive: false } },
      { new: true },
    ).lean();

    if (!customer) {
      throw new AppError(404, 'NOT_FOUND', 'Customer not found');
    }

    return apiSuccess({ customer, deactivated: true });
  } catch (err) {
    return handleApiError(err);
  }
}
