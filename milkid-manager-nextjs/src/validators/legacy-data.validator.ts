import { z } from 'zod';
import { isoDateSchema, isoMonthSchema } from './date.validator';

export const legacyCustomerSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().trim().min(1),
  phone: z.string().trim().optional().default(''),
  area: z.string().trim().optional().default(''),
  qty: z.number().positive(),
  price: z.number().min(0),
  bottles: z.number().int().min(0).optional().default(0),
});

export const legacyCostSchema = z.object({
  feed: z.number().min(0).default(6000),
  labor: z.number().min(0).default(0),
  vet: z.number().min(0).default(500),
  pack: z.number().min(0).default(1500),
  fuel: z.number().min(0).default(1500),
  other: z.number().min(0).default(500),
  liters: z.number().min(0).default(9),
  price: z.number().min(0).default(90),
  yield: z.number().min(0).default(8),
  target: z.number().min(0).default(30),
});

export const legacyDataSchema = z.object({
  c: z.array(legacyCustomerSchema).default([]),
  log: z.record(isoDateSchema, z.record(z.string(), z.boolean())).default({}),
  paid: z.record(isoMonthSchema, z.record(z.string(), z.number())).default({}),
  cost: legacyCostSchema.optional(),
});

export type LegacyDataPayload = z.infer<typeof legacyDataSchema>;
