import { z } from 'zod';

export const objectIdSchema = z
  .string()
  .regex(/^[a-fA-F0-9]{24}$/, 'Invalid MongoDB ObjectId');

export const phoneSchema = z
  .string()
  .trim()
  .transform(v => v.replace(/\s+/g, ''))
  .refine(v => v === '' || /^[6-9][0-9]{9}$/.test(v), {
    message: 'Phone must be a valid 10-digit Indian mobile number',
  });

export const createCustomerApiSchema = z
  .object({
    name: z.string().trim().min(1, 'Customer name is required').max(120),
    phone: phoneSchema.optional().default(''),
    area: z.string().trim().max(120, 'Area must be 120 characters or less').optional().default(''),
    dailyQuantityMl: z
      .number()
      .int('Daily quantity must be an integer (mL)')
      .positive('Daily quantity must be greater than 0'),
    pricePerLitrePaise: z
      .number()
      .int('Price must be an integer (paise)')
      .min(0, 'Price cannot be negative'),
  })
  .strict();

export const updateCustomerApiSchema = z
  .object({
    name: z.string().trim().min(1, 'Customer name is required').max(120).optional(),
    phone: phoneSchema.optional(),
    area: z.string().trim().max(120, 'Area must be 120 characters or less').optional(),
    dailyQuantityMl: z
      .number()
      .int('Daily quantity must be an integer (mL)')
      .positive('Daily quantity must be greater than 0')
      .optional(),
    pricePerLitrePaise: z
      .number()
      .int('Price must be an integer (paise)')
      .min(0, 'Price cannot be negative')
      .optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

export const customerQuerySchema = z.object({
  search: z.string().trim().max(100).optional().default(''),
  area: z.string().trim().max(120).optional().default(''),
  status: z.enum(['all', 'active', 'inactive']).optional().default('active'),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  sortBy: z.enum(['name', 'customerCode', 'area', 'createdAt']).optional().default('name'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('asc'),
});
