import type { NextRequest } from 'next/server';
import { AppError, handleApiError } from '@/lib/api-errors';
import { apiSuccess } from '@/lib/api-response';
import { connectToDatabase } from '@/lib/db';
import { requireAdmin } from '@/lib/require-admin';
import { MessageTemplate } from '@/models/MessageTemplate';
import { objectIdSchema } from '@/validators/customer.validator';
import { updateMessageTemplateSchema } from '@/validators/message.validator';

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
      throw new AppError(400, 'INVALID_ID', 'Invalid template ID');
    }

    const template = await MessageTemplate.findById(parsedId.data).lean();
    if (!template) {
      throw new AppError(404, 'NOT_FOUND', 'Message template not found');
    }

    return apiSuccess({ template });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const admin = await requireAdmin();
    await connectToDatabase();

    const { id } = await context.params;
    const parsedId = objectIdSchema.safeParse(id);
    if (!parsedId.success) {
      throw new AppError(400, 'INVALID_ID', 'Invalid template ID');
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new AppError(400, 'BAD_REQUEST', 'Invalid JSON payload');
    }

    const { content } = updateMessageTemplateSchema.parse(body);

    const template = await MessageTemplate.findByIdAndUpdate(
      parsedId.data,
      { $set: { content, updatedBy: admin.id } },
      { new: true, runValidators: true },
    ).lean();

    if (!template) {
      throw new AppError(404, 'NOT_FOUND', 'Message template not found');
    }

    return apiSuccess({ template });
  } catch (err) {
    return handleApiError(err);
  }
}
