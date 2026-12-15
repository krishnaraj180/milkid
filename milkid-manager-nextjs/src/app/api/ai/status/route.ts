import { getAIConfig } from '@/lib/ai/config';
import { getFeatureFlags } from '@/lib/feature-flags';
import { handleApiError } from '@/lib/api-errors';
import { apiSuccess } from '@/lib/api-response';
import { requireAdmin } from '@/lib/require-admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await requireAdmin();
    const config = getAIConfig();
    const flags = getFeatureFlags();
    return apiSuccess({
      enabled: flags.aiAssistantEnabled && config.enabled,
      flags,
      provider: config.provider,
      model: config.model,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
