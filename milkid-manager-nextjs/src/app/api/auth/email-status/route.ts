import { handleApiError } from '@/lib/api-errors';
import { apiSuccess } from '@/lib/api-response';
import { requireAdmin } from '@/lib/require-admin';
import { User } from '@/models/User';
import { getAuthEmailStatus } from '@/services/auth-email.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const admin = await requireAdmin();
    const user = await User.findById(admin.id).select('pendingEmail').lean();
    return apiSuccess({
      ...getAuthEmailStatus(),
      pendingEmail: user?.pendingEmail ?? null,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
