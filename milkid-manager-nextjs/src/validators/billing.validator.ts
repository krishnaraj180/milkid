import { z } from 'zod';
import { isoMonthSchema } from './date.validator';

export const billingQuerySchema = z.object({
  month: isoMonthSchema.optional(),
  search: z.string().trim().max(100).optional().default(''),
  area: z.string().trim().max(120).optional().default(''),
  paymentStatus: z
    .enum(['all', 'unpaid', 'partially_paid', 'paid', 'credit', 'no_charges'])
    .optional()
    .default('all'),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});
