import { handleApiError } from '@/lib/api-errors';
import { apiSuccess } from '@/lib/api-response';
import { requireAdmin } from '@/lib/require-admin';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const admin = await requireAdmin();
    return apiSuccess({ user: admin });
  } catch (err) {
    return handleApiError(err);
  }
}
