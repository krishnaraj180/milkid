import { z } from 'zod';

export const voiceInterpretRequestSchema = z
  .object({
    transcript: z.string().trim().min(1, 'Transcript cannot be empty').max(600),
    language: z.enum(['auto', 'en', 'ta', 'tanglish']).optional().default('auto'),
  })
  .strict();

export const extractedVoiceSchema = z.object({
  intent: z.enum([
    'PREPARE_DELIVERY_UPDATE',
    'PREPARE_PAYMENT_ENTRY',
    'PREPARE_BOTTLE_ISSUE',
    'PREPARE_BOTTLE_RETURN',
    'PREPARE_CUSTOMER_CREATION',
    'UNKNOWN_INTENT',
  ]),
  customerName: z.string().trim().optional(),
  quantityLitres: z.number().positive().optional(),
  amountRupees: z.number().positive().optional(),
  priceRupees: z.number().min(0).optional(),
  bottleQty: z.number().int().positive().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  paymentMethod: z.enum(['cash', 'UPI', 'bank_transfer', 'other']).optional(),
  area: z.string().trim().optional(),
  phone: z.string().trim().optional(),
});

export const confirmActionSchema = z
  .object({
    draftId: z.string().min(1),
    customerId: z.string().regex(/^[a-fA-F0-9]{24}$/).optional(),
  })
  .strict();
