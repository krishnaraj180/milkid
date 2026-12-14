import { z } from 'zod';
import { objectIdSchema } from './customer.validator';

export const deliveryStatusSchema = z.enum(['pending', 'delivered', 'skipped']);

export const upsertDeliverySchema = z
  .object({
    customerId: objectIdSchema,
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
    status: deliveryStatusSchema,
  })
  .strict();

export const deliveryQuerySchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD')
    .optional(),
  customerId: objectIdSchema.optional(),
  area: z.string().trim().max(120).optional(),
  status: deliveryStatusSchema.optional(),
});
