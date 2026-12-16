import { z } from 'zod';

export const generateReportSchema = z
  .object({
    reportType: z.enum(['daily_deliveries', 'monthly_billing', 'customers', 'costs']),
    reportingPeriod: z.string().trim().min(1).max(30),
    idempotencyKey: z.string().trim().min(4).max(120).optional(),
  })
  .strict();
