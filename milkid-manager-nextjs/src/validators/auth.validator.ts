import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const strongPasswordSchema = z
  .string()
  .min(10, 'Password must be at least 10 characters')
  .regex(/[A-Z]/, 'Password must include an uppercase letter')
  .regex(/[a-z]/, 'Password must include a lowercase letter')
  .regex(/[0-9]/, 'Password must include a number');

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: strongPasswordSchema,
});

export const changeEmailSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newEmail: z.string().trim().email('Enter a valid email address').toLowerCase(),
});

export const requestPasswordResetSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').toLowerCase(),
});

export const completePasswordResetSchema = z.object({
  token: z.string().min(1),
  newPassword: strongPasswordSchema,
});

export type LoginInput = z.infer<typeof loginSchema>;
