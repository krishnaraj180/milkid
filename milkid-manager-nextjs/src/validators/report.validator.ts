import { z } from 'zod';

export const communicationSettingsSchema = z
  .object({
    ownerName: z.string().trim().min(1, 'Owner name is required').max(120),
    email: z.string().trim().email('Enter a valid email address').or(z.literal('')),
    whatsappNumber: z
      .string()
      .trim()
      .refine(v => v === '' || /^\+[1-9][0-9]{7,14}$/.test(v), {
        message: 'WhatsApp number must be in E.164 format (e.g. +919876543210)',
      }),
    emailEnabled: z.boolean(),
    whatsappEnabled: z.boolean(),
  })
  .strict();

export const generateReportSchema = z
  .object({
    reportType: z.enum(['daily_deliveries', 'monthly_billing', 'customers', 'costs']),
    reportingPeriod: z.string().trim().min(1).max(30),
    idempotencyKey: z.string().trim().min(4).max(120).optional(),
  })
  .strict();
