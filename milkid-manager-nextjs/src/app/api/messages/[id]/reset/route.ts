import type { NextRequest } from 'next/server';
import { MESSAGE_TEMPLATES } from '@/constants/templates';
import { AppError, handleApiError } from '@/lib/api-errors';
import { apiSuccess } from '@/lib/api-response';
import { connectToDatabase } from '@/lib/db';
import { requireAdmin } from '@/lib/require-admin';
import { MessageTemplate } from '@/models/MessageTemplate';
import { objectIdSchema } from '@/validators/customer.validator';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: NextRequest, context: RouteContext) {
  try {
    const admin = await requireAdmin();
    await connectToDatabase();

    const { id } = await context.params;
    const parsedId = objectIdSchema.safeParse(id);
    if (!parsedId.success) {
      throw new AppError(400, 'INVALID_ID', 'Invalid template ID');
    }

    const existing = await MessageTemplate.findById(parsedId.data);
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Message template not found');
    }

    const original = MESSAGE_TEMPLATES.find(t => t.id === existing.templateKey);
    if (!original) {
      throw new AppError(404, 'NOT_FOUND', 'Default template content not found');
    }

    existing.content = original.text;
    existing.updatedBy = admin.id as unknown as typeof existing.updatedBy;
    await existing.save();

    return apiSuccess({ template: existing });
  } catch (err) {
    return handleApiError(err);
  }
}
