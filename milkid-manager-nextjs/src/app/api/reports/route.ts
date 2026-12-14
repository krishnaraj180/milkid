import { handleApiError } from '@/lib/api-errors';
import { apiSuccess } from '@/lib/api-response';
import { connectToDatabase } from '@/lib/db';
import { requireAdmin } from '@/lib/require-admin';
import { Report } from '@/models/Report';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await requireAdmin();
    await connectToDatabase();

    const items = await Report.find({})
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    return apiSuccess({ items });
  } catch (err) {
    return handleApiError(err);
  }
}
