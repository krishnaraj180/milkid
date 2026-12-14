import { z } from 'zod';
import { objectIdSchema } from './customer.validator';

export const paymentMethodSchema = z.enum(['cash', 'UPI', 'bank_transfer', 'other']);

export const createPaymentApiSchema = z
  .object({
    customerId: objectIdSchema,
    amountPaise: z.number().int().positive('Payment amount must be greater than 0'),
    billingMonth: z.string().regex(/^\d{4}-\d{2}$/, 'Billing month must be YYYY-MM'),
    paymentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Payment date must be YYYY-MM-DD'),
    paymentMethod: paymentMethodSchema.default('cash'),
    referenceNumber: z.string().trim().max(120).optional(),
    notes: z.string().trim().max(300).optional(),
    idempotencyKey: z.string().trim().min(4, 'idempotencyKey is required').max(120),
    confirmOverpayment: z.boolean().optional().default(false),
  })
  .strict();

export const paymentQuerySchema = z.object({
  customerId: objectIdSchema.optional(),
  month: z.string().regex(/^\d{4}-\d{2}$/).optional(),
  paymentMethod: paymentMethodSchema.optional(),
  status: z.enum(['recorded', 'reversed']).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export const reversePaymentSchema = z
  .object({
    reason: z.string().trim().min(3, 'Reversal reason is required').max(300),
  })
  .strict();
