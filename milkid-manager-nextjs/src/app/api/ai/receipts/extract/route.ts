import crypto from 'node:crypto';
import type { NextRequest } from 'next/server';
import { getAIConfig } from '@/lib/ai/config';
import { getFeatureFlags } from '@/lib/feature-flags';
import {
  detectFileMimeFromSignature,
  EXPENSE_CATEGORIES,
  extractedReceiptSchema,
} from '@/lib/ai/receipts/schemas';
import { AppError, handleApiError } from '@/lib/api-errors';
import { apiSuccess } from '@/lib/api-response';
import { connectToDatabase } from '@/lib/db';
import { requireAdmin } from '@/lib/require-admin';
import { Expense } from '@/models/Expense';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    await requireAdmin();
    if (!getFeatureFlags().receiptScannerEnabled) {
      throw new AppError(403, 'FEATURE_DISABLED', 'Receipt scanner is disabled');
    }
    if (!getAIConfig().enabled) {
      throw new AppError(503, 'AI_DISABLED', 'AI features are disabled');
    }
    await connectToDatabase();

    const formData = await request.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      throw new AppError(400, 'BAD_REQUEST', 'Receipt file is required');
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = new Uint8Array(arrayBuffer);
    const mimeType = detectFileMimeFromSignature(buffer);
    if (!mimeType) {
      throw new AppError(
        422,
        'UNSUPPORTED_FILE',
        'Unsupported or corrupted file. Upload a valid JPEG, PNG, WebP, or PDF.',
      );
    }

    const maxBytes =
      mimeType === 'application/pdf'
        ? (Number(process.env.RECEIPT_MAX_PDF_MB) || 15) * 1024 * 1024
        : (Number(process.env.RECEIPT_MAX_IMAGE_MB) || 10) * 1024 * 1024;

    if (buffer.byteLength > maxBytes) {
      throw new AppError(422, 'FILE_TOO_LARGE', 'Receipt file exceeds maximum allowed size');
    }

    const receiptHash = crypto.createHash('sha256').update(buffer).digest('hex');
    const duplicate = await Expense.findOne({ receiptHash })
      .select('vendorName receiptDate amountPaise category')
      .lean();

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new AppError(
        503,
        'AI_UNAVAILABLE',
        'Gemini API key is required for receipt scanning. You can still enter expenses manually.',
      );
    }

    const config = getAIConfig();
    const model = config.provider === 'gemini' ? config.model : 'gemini-2.5-flash';

    const prompt = [
      'Extract structured expense data from this dairy business receipt (English or Tamil).',
      `Allowed categories: ${EXPENSE_CATEGORIES.join(', ')}.`,
      'Return ONLY valid JSON with keys:',
      'vendorName (string|null), receiptNumber (string|null), receiptDate (YYYY-MM-DD|null), category (one of allowed categories|null), totalPaise (integer in paise, e.g. Rs.100 = 10000, or null), notes (string|null).',
      'Never invent missing values; use null if unreadable.',
    ].join('\n');

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(30_000),
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [
                { text: prompt },
                {
                  inlineData: {
                    mimeType,
                    data: Buffer.from(buffer).toString('base64'),
                  },
                },
              ],
            },
          ],
          generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 400 },
        }),
      },
    );

    if (!res.ok) {
      throw new AppError(502, 'AI_ERROR', `Receipt extraction failed (HTTP ${res.status})`);
    }

    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}';
    const extracted = extractedReceiptSchema.parse(JSON.parse(rawText));

    return apiSuccess({
      receiptHash,
      extracted,
      duplicateWarning: duplicate
        ? `Possible duplicate: ${duplicate.vendorName} on ${duplicate.receiptDate}`
        : null,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
