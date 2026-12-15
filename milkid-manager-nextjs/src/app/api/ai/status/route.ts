import { getAIConfig } from '@/lib/ai/config';
import { handleApiError } from '@/lib/api-errors';
import { apiSuccess } from '@/lib/api-response';
import { requireAdmin } from '@/lib/require-admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await requireAdmin();
    const config = getAIConfig();
    return apiSuccess({
      enabled: config.enabled,
      provider: config.provider,
      model: config.model,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
