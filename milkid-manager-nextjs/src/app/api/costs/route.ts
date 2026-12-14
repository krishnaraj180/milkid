import type { NextRequest } from 'next/server';
import { AppError, handleApiError } from '@/lib/api-errors';
import { apiSuccess } from '@/lib/api-response';
import { calculateCostAndGrowth } from '@/lib/calculations/costs';
import { connectToDatabase } from '@/lib/db';
import { requireAdmin } from '@/lib/require-admin';
import { CostSettings } from '@/models/CostSettings';
import { updateCostSettingsSchema } from '@/validators/cost.validator';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await requireAdmin();
    await connectToDatabase();

    let settings = await CostSettings.findOne({ singletonKey: 'default' }).lean();
    if (!settings) {
      settings = (await CostSettings.create({ singletonKey: 'default' })).toObject();
    }

    const calculations = calculateCostAndGrowth(settings);
    return apiSuccess({ settings, calculations });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const admin = await requireAdmin();
    await connectToDatabase();

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new AppError(400, 'BAD_REQUEST', 'Invalid JSON payload');
    }

    const input = updateCostSettingsSchema.parse(body);

    const settings = await CostSettings.findOneAndUpdate(
      { singletonKey: 'default' },
      { $set: { ...input, updatedBy: admin.id } },
      { new: true, upsert: true, runValidators: true },
    ).lean();

    const calculations = calculateCostAndGrowth(settings!);
    return apiSuccess({ settings, calculations });
  } catch (err) {
    return handleApiError(err);
  }
}
