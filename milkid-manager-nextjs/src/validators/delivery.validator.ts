import { z } from 'zod';
import { objectIdSchema } from './customer.validator';
import { isoDateSchema } from './date.validator';

export const deliveryStatusSchema = z.enum(['pending', 'delivered', 'skipped']);

export const upsertDeliverySchema = z
  .object({
    customerId: objectIdSchema,
    date: isoDateSchema,
    status: deliveryStatusSchema,
  })
  .strict();

export const deliveryQuerySchema = z.object({
  date: isoDateSchema.optional(),
  customerId: objectIdSchema.optional(),
  area: z.string().trim().max(120).optional(),
  status: deliveryStatusSchema.optional(),
});
