import { z } from 'zod';
import { isValidCalendarDate, isValidCalendarMonth } from './date.validator';

export const generateReportSchema = z
  .object({
    reportType: z.enum(['daily_deliveries', 'monthly_billing', 'customers', 'costs']),
    reportingPeriod: z.string().trim().min(1).max(30),
    idempotencyKey: z.string().trim().min(4).max(120).optional(),
  })
  .strict()
  .superRefine(({ reportType, reportingPeriod }, context) => {
    const validPeriod =
      reportType === 'daily_deliveries'
        ? isValidCalendarDate(reportingPeriod)
        : reportType === 'monthly_billing' || reportType === 'costs'
          ? isValidCalendarMonth(reportingPeriod)
          : true;

    if (!validPeriod) {
      context.addIssue({
        code: 'custom',
        path: ['reportingPeriod'],
        message:
          reportType === 'daily_deliveries'
            ? 'Reporting period must be a valid YYYY-MM-DD date'
            : 'Reporting period must be a valid YYYY-MM month',
      });
    }
  });
