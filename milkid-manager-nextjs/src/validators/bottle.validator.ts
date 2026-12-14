import { z } from 'zod';
import { objectIdSchema } from './customer.validator';

export const bottleTransactionTypeSchema = z.enum(['issued', 'returned', 'adjustment']);

export const createBottleTransactionSchema = z
  .object({
    customerId: objectIdSchema,
    transactionType: bottleTransactionTypeSchema,
    quantity: z
      .number()
      .int('Bottle quantity must be an integer')
      .positive('Bottle quantity must be greater than 0'),
    idempotencyKey: z.string().trim().min(4, 'idempotencyKey is required').max(120),
    reason: z.string().trim().max(200).optional(),
  })
  .strict();

export const bottleQuerySchema = z.object({
  customerId: objectIdSchema.optional(),
  transactionType: bottleTransactionTypeSchema.optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});
