import { z } from 'zod';

export const billingQuerySchema = z.object({
  month: z
    .string()
    .regex(/^\d{4}-\d{2}$/, 'Month must be YYYY-MM')
    .optional(),
  search: z.string().trim().max(100).optional().default(''),
  area: z.string().trim().max(120).optional().default(''),
  paymentStatus: z
    .enum(['all', 'unpaid', 'partially_paid', 'paid', 'credit', 'no_charges'])
    .optional()
    .default('all'),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});
