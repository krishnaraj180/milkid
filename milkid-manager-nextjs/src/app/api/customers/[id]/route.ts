import type { NextRequest } from 'next/server';
import { AppError, handleApiError } from '@/lib/api-errors';
import { apiSuccess } from '@/lib/api-response';
import { connectToDatabase } from '@/lib/db';
import { requireAdmin } from '@/lib/require-admin';
import { Customer } from '@/models/Customer';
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

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    await requireAdmin();
    await connectToDatabase();

    const { id } = await context.params;
    const parsedId = objectIdSchema.safeParse(id);
    if (!parsedId.success) {
      throw new AppError(400, 'INVALID_ID', 'Invalid customer ID');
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
