import { z } from 'zod';

export const updateMessageTemplateSchema = z
  .object({
    content: z.string().trim().min(1, 'Message content cannot be empty').max(2000),
  })
  .strict();
