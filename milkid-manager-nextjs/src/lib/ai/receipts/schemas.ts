import { z } from 'zod';

export const EXPENSE_CATEGORIES = [
  'Milk procurement',
  'Fuel',
  'Transportation',
  'Electricity',
  'Glass bottle purchases',
  'Packaging',
  'Equipment maintenance',
  'Cleaning supplies',
  'Labour',
  'Rent',
  'Other expenses',
] as const;

export const extractedReceiptSchema = z.object({
  vendorName: z.string().trim().nullable(),
  receiptNumber: z.string().trim().nullable(),
  receiptDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  category: z.enum(EXPENSE_CATEGORIES).nullable(),
  totalPaise: z.number().int().min(0).nullable(),
  notes: z.string().trim().nullable(),
});

export type ExtractedReceipt = z.infer<typeof extractedReceiptSchema>;

export const createExpenseSchema = z
  .object({
    vendorName: z.string().trim().min(1, 'Vendor name is required').max(150),
    receiptNumber: z.string().trim().max(80).optional(),
    receiptDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
    category: z.enum(EXPENSE_CATEGORIES),
    amountPaise: z.number().int().min(0, 'Amount cannot be negative'),
    entrySource: z.enum(['manual', 'voice', 'receipt_scan']).default('receipt_scan'),
    receiptHash: z.string().optional(),
    notes: z.string().trim().max(300).optional(),
    idempotencyKey: z.string().trim().min(4).max(120),
  })
  .strict();

export function detectFileMimeFromSignature(buffer: Uint8Array): string | null {
  if (buffer.length < 4) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  // PNG: 89 50 4E 47
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return 'image/png';
  }
  // PDF: %PDF
  if (buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46) {
    return 'application/pdf';
  }
  // WebP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return 'image/webp';
  }
  return null;
}
