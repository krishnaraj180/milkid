import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { runMilkidAgent } from '@/lib/ai/agent';
import { getAIConfig } from '@/lib/ai/config';
import { getFeatureFlags } from '@/lib/feature-flags';
import { AppError, handleApiError } from '@/lib/api-errors';
import { apiSuccess } from '@/lib/api-response';
import { connectToDatabase } from '@/lib/db';
import { checkRateLimit } from '@/lib/rate-limit';
import { requireAdmin } from '@/lib/require-admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const chatRequestSchema = z
  .object({
    message: z.string().trim().min(1, 'Message cannot be empty').max(600),
    language: z.enum(['auto', 'en', 'ta', 'tanglish']).optional().default('auto'),
    history: z
      .array(
        z.object({
          role: z.enum(['user', 'assistant']),
          content: z.string().max(1000),
        }),
      )
      .max(10)
      .optional()
      .default([]),
  })
  .strict();

export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdmin();
    if (!getFeatureFlags().aiAssistantEnabled) {
      throw new AppError(403, 'FEATURE_DISABLED', 'AI Assistant is disabled');
    }
    const config = getAIConfig();

    const rate = checkRateLimit(
      `ai:${admin.id}`,
      config.dailyRequestLimit,
      24 * 60 * 60 * 1000,
    );
    if (!rate.allowed) {
      throw new AppError(429, 'RATE_LIMITED', 'Daily AI request limit reached');
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new AppError(400, 'BAD_REQUEST', 'Invalid JSON payload');
    }

    const input = chatRequestSchema.parse(body);
    await connectToDatabase();

    const response = await runMilkidAgent(input);
    return apiSuccess(response);
  } catch (err) {
    if (process.env.NODE_ENV === 'development') {
      console.error('[ai/chat] Error:', err instanceof Error ? err.message : err);
    }
    return handleApiError(err);
  }
}
