import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { AppError, handleApiError } from '@/lib/api-errors';
import { apiSuccess } from '@/lib/api-response';
import { connectToDatabase } from '@/lib/db';
import { requireAdmin } from '@/lib/require-admin';
import { AIActionDraft } from '@/models/AIActionDraft';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const cancelSchema = z.object({ draftId: z.string().min(1) }).strict();

export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdmin();
    await connectToDatabase();

    const body = await request.json();
    const { draftId } = cancelSchema.parse(body);

    const draft = await AIActionDraft.findOne({ draftId });
    if (!draft) throw new AppError(404, 'NOT_FOUND', 'Draft not found');
    if (String(draft.ownerId) !== admin.id) throw new AppError(403, 'FORBIDDEN', 'Unauthorized');

    if (draft.status === 'pending') {
      draft.status = 'cancelled';
      await draft.save();
    }

    return apiSuccess({ cancelled: true });
  } catch (err) {
    return handleApiError(err);
  }
}
