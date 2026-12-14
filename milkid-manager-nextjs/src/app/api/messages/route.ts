import { MESSAGE_TEMPLATES } from '@/constants/templates';
import { handleApiError } from '@/lib/api-errors';
import { apiSuccess } from '@/lib/api-response';
import { connectToDatabase } from '@/lib/db';
import { requireAdmin } from '@/lib/require-admin';
import { MessageTemplate } from '@/models/MessageTemplate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await requireAdmin();
    await connectToDatabase();

    const existing = await MessageTemplate.find({}).lean();
    const existingKeys = new Set(existing.map(t => t.templateKey));

    const missing = MESSAGE_TEMPLATES.filter(t => !existingKeys.has(t.id)).map(t => ({
      templateKey: t.id,
      title: t.title,
      language: t.id.includes('-ta') ? 'ta' : 'en',
      content: t.text,
    }));

    if (missing.length > 0) {
      await MessageTemplate.insertMany(missing, { ordered: false });
    }

    const items = await MessageTemplate.find({}).sort({ createdAt: 1 }).lean();
    return apiSuccess({ items });
  } catch (err) {
    return handleApiError(err);
  }
}
