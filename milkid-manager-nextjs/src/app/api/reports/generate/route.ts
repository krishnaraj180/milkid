import crypto from 'node:crypto';
import type { NextRequest } from 'next/server';
import { AppError, handleApiError } from '@/lib/api-errors';
import { apiSuccess } from '@/lib/api-response';
import { getBusinessDate } from '@/lib/date';
import { connectToDatabase } from '@/lib/db';
import { mlToLitres, paiseToRupees } from '@/lib/money';
import { buildPdfBuffer } from '@/lib/pdf';
import { requireAdmin } from '@/lib/require-admin';
import { CommunicationSettings } from '@/models/CommunicationSettings';
import { CostSettings } from '@/models/CostSettings';
import { Customer } from '@/models/Customer';
import { Delivery } from '@/models/Delivery';
import { Payment } from '@/models/Payment';
import { Report, type DeliveryChannelStatus } from '@/models/Report';
import { sendOwnerEmail, sendOwnerWhatsApp } from '@/services/owner-delivery.service';
import { generateReportSchema } from '@/validators/report.validator';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdmin();
    await connectToDatabase();

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new AppError(400, 'BAD_REQUEST', 'Invalid JSON payload');
    }

    const input = generateReportSchema.parse(body);

    if (input.idempotencyKey) {
      const existing = await Report.findOne({ idempotencyKey: input.idempotencyKey }).lean();
      if (existing) {
        return apiSuccess({ report: existing, duplicate: true });
      }
    }

    const lines: string[] = [`Reporting Period: ${input.reportingPeriod}`, `Generated: ${getBusinessDate()}`];
    let title = `Milkid Manager - ${input.reportType}`;

    if (input.reportType === 'customers') {
      title = 'Milkid Manager - Customer Records';
      const customers = await Customer.find({}).sort({ name: 1 }).lean();
      lines.push(`Total Customers: ${customers.length}`, '---');
      for (const c of customers) {
        lines.push(
          `${c.customerCode} | ${c.name} | ${c.area || '-'} | ${mlToLitres(c.dailyQuantityMl)}L | Rs.${paiseToRupees(c.pricePerLitrePaise)} | Bottles:${c.bottleBalance}`,
        );
      }
    } else if (input.reportType === 'daily_deliveries') {
      title = `Milkid Manager - Daily Deliveries (${input.reportingPeriod})`;
      const deliveries = await Delivery.find({ deliveryDate: input.reportingPeriod }).lean();
      const totalMl = deliveries.reduce((s, d) => s + (d.status === 'delivered' ? d.quantityMl : 0), 0);
      const totalPaise = deliveries.reduce((s, d) => s + (d.status === 'delivered' ? d.amountPaise : 0), 0);
      lines.push(`Delivered Litres: ${mlToLitres(totalMl)}L | Revenue: Rs.${paiseToRupees(totalPaise)}`, '---');
      for (const d of deliveries) {
        lines.push(`Customer ${d.customerId} | ${d.status} | ${mlToLitres(d.quantityMl)}L | Rs.${paiseToRupees(d.amountPaise)}`);
      }
    } else if (input.reportType === 'monthly_billing') {
      title = `Milkid Manager - Monthly Billing (${input.reportingPeriod})`;
      const [deliveries, payments] = await Promise.all([
        Delivery.find({ deliveryDate: { $regex: `^${input.reportingPeriod}-` }, status: 'delivered' }).lean(),
        Payment.find({ billingMonth: input.reportingPeriod, status: 'recorded' }).lean(),
      ]);
      const billed = deliveries.reduce((s, d) => s + d.amountPaise, 0);
      const paid = payments.reduce((s, p) => s + p.amountPaise, 0);
      lines.push(
        `Total Billed: Rs.${paiseToRupees(billed)}`,
        `Total Collected: Rs.${paiseToRupees(paid)}`,
        `Outstanding: Rs.${paiseToRupees(Math.max(0, billed - paid))}`,
      );
    } else if (input.reportType === 'costs') {
      title = 'Milkid Manager - Operating Cost Summary';
      const cost = await CostSettings.findOne({ singletonKey: 'default' }).lean();
      if (cost) {
        lines.push(
          `Feed: Rs.${paiseToRupees(cost.feedPaise)}`,
          `Labour: Rs.${paiseToRupees(cost.labourPaise)}`,
          `Vet: Rs.${paiseToRupees(cost.veterinaryPaise)}`,
          `Packaging: Rs.${paiseToRupees(cost.packagingPaise)}`,
          `Transport: Rs.${paiseToRupees(cost.transportPaise)}`,
          `Other: Rs.${paiseToRupees(cost.otherPaise)}`,
        );
      }
    }

    const pdfBuffer = buildPdfBuffer(title, lines);
    const fileChecksum = crypto.createHash('sha256').update(pdfBuffer).digest('hex');
    const reportId = `RPT-${Date.now()}`;
    const fileName = `milkid-${input.reportType}-${input.reportingPeriod}.pdf`;

    const comm = await CommunicationSettings.findOne({ singletonKey: 'default' }).lean();

    let emailStatus: DeliveryChannelStatus = 'disabled';
    let emailMessageId: string | undefined;
    if (comm?.emailEnabled && comm.email) {
      const res = await sendOwnerEmail({
        to: comm.email,
        subject: `${title} — ${input.reportingPeriod}`,
        fileName,
        pdfBuffer,
      });
      emailStatus = res.status;
      emailMessageId = res.messageId;
    }

    let whatsappStatus: DeliveryChannelStatus = 'disabled';
    let whatsappMessageId: string | undefined;
    if (comm?.whatsappEnabled && comm.whatsappNumber) {
      const res = await sendOwnerWhatsApp({
        to: comm.whatsappNumber,
        fileName,
        caption: `${title} (${input.reportingPeriod})`,
        pdfBuffer,
      });
      whatsappStatus = res.status;
      whatsappMessageId = res.messageId;
    }

    const report = await Report.create({
      reportId,
      reportType: input.reportType,
      reportingPeriod: input.reportingPeriod,
      fileName,
      fileChecksum,
      fileSize: pdfBuffer.length,
      pdfBase64: pdfBuffer.toString('base64'),
      generatedBy: admin.id,
      generatedAt: new Date(),
      emailDeliveryStatus: emailStatus,
      whatsappDeliveryStatus: whatsappStatus,
      emailMessageId,
      whatsappMessageId,
      idempotencyKey: input.idempotencyKey,
    });

    const safeReport = report.toObject();
    delete (safeReport as { pdfBase64?: string }).pdfBase64;

    return apiSuccess({ report: safeReport }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
