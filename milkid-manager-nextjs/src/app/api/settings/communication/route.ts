import type { NextRequest } from 'next/server';
import { AppError, handleApiError } from '@/lib/api-errors';
import { apiSuccess } from '@/lib/api-response';
import { connectToDatabase } from '@/lib/db';
import { logEvent } from '@/lib/logger';
import { requireAdmin } from '@/lib/require-admin';
import { CommunicationSettings } from '@/models/CommunicationSettings';
import { communicationSettingsSchema } from '@/validators/report.validator';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await requireAdmin();
    await connectToDatabase();

    let settings = await CommunicationSettings.findOne({ singletonKey: 'default' }).lean();
    if (!settings) {
      settings = (await CommunicationSettings.create({ singletonKey: 'default' })).toObject();
    }
    return apiSuccess({ settings });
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

    const input = communicationSettingsSchema.parse(body);
    if (input.emailEnabled && !input.email) {
      throw new AppError(422, 'VALIDATION_ERROR', 'Email address is required when email delivery is enabled');
    }
    if (input.whatsappEnabled && !input.whatsappNumber) {
      throw new AppError(422, 'VALIDATION_ERROR', 'WhatsApp number is required when WhatsApp delivery is enabled');
    }

    const settings = await CommunicationSettings.findOneAndUpdate(
      { singletonKey: 'default' },
      { $set: { ...input, updatedBy: admin.id } },
      { new: true, upsert: true, runValidators: true },
    ).lean();

    logEvent('info', 'communication_settings.updated', { updatedBy: admin.id });
    return apiSuccess({ settings });
  } catch (err) {
    return handleApiError(err);
  }
}
