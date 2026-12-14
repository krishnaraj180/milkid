import type { NextRequest } from 'next/server';
import { AppError, handleApiError } from '@/lib/api-errors';
import { apiSuccess } from '@/lib/api-response';
import { connectToDatabase } from '@/lib/db';
import { requireAdmin } from '@/lib/require-admin';
import { CommunicationSettings } from '@/models/CommunicationSettings';
import { Report } from '@/models/Report';
import { sendOwnerEmail, sendOwnerWhatsApp } from '@/services/owner-delivery.service';
import { objectIdSchema } from '@/validators/customer.validator';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: NextRequest, context: RouteContext) {
  try {
    await requireAdmin();
    await connectToDatabase();

    const { id } = await context.params;
    const parsedId = objectIdSchema.safeParse(id);
    if (!parsedId.success) {
      throw new AppError(400, 'INVALID_ID', 'Invalid report ID');
    }

    const report = await Report.findById(parsedId.data).select('+pdfBase64');
    if (!report) {
      throw new AppError(404, 'NOT_FOUND', 'Report not found');
    }

    const comm = await CommunicationSettings.findOne({ singletonKey: 'default' }).lean();
    const pdfBuffer = Buffer.from(report.pdfBase64, 'base64');

    if (report.emailDeliveryStatus === 'failed' && comm?.emailEnabled && comm.email) {
      const res = await sendOwnerEmail({
        to: comm.email,
        subject: `Milkid Manager — ${report.reportType} (${report.reportingPeriod})`,
        fileName: report.fileName,
        pdfBuffer,
      });
      report.emailDeliveryStatus = res.status;
      if (res.messageId) report.emailMessageId = res.messageId;
    }

    if (report.whatsappDeliveryStatus === 'failed' && comm?.whatsappEnabled && comm.whatsappNumber) {
      const res = await sendOwnerWhatsApp({
        to: comm.whatsappNumber,
        fileName: report.fileName,
        caption: `Milkid Manager — ${report.reportType} (${report.reportingPeriod})`,
        pdfBuffer,
      });
      report.whatsappDeliveryStatus = res.status;
      if (res.messageId) report.whatsappMessageId = res.messageId;
    }

    await report.save();
    const safeReport = report.toObject();
    delete (safeReport as { pdfBase64?: string }).pdfBase64;

    return apiSuccess({ report: safeReport });
  } catch (err) {
    return handleApiError(err);
  }
}
