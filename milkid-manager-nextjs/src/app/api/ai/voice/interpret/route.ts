import crypto from 'node:crypto';
import type { NextRequest } from 'next/server';
import { getAIConfig } from '@/lib/ai/config';
import { getFeatureFlags } from '@/lib/feature-flags';
import {
  extractedVoiceSchema,
  voiceInterpretRequestSchema,
} from '@/lib/ai/voice/intent-registry';
import type { CustomerMatch, VoiceCommandResult } from '@/lib/ai/voice/types';
import { AppError, handleApiError } from '@/lib/api-errors';
import { apiSuccess } from '@/lib/api-response';
import { getBusinessDate } from '@/lib/date';
import { connectToDatabase } from '@/lib/db';
import { requireAdmin } from '@/lib/require-admin';
import { AIActionDraft } from '@/models/AIActionDraft';
import { Customer } from '@/models/Customer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function extractWithAI(transcript: string, today: string) {
  const config = getAIConfig();
  if (!config.enabled) {
    throw new AppError(503, 'AI_DISABLED', 'AI Assistant is disabled. Please configure an API key.');
  }

  const prompt = [
    `Today's business date (Asia/Kolkata): ${today}.`,
    'Extract a single JSON object from the following dairy business voice command (English, Tamil, or Tanglish).',
    'Allowed intents: PREPARE_DELIVERY_UPDATE, PREPARE_PAYMENT_ENTRY, PREPARE_BOTTLE_ISSUE, PREPARE_BOTTLE_RETURN, PREPARE_CUSTOMER_CREATION, UNKNOWN_INTENT.',
    'Return ONLY valid JSON with keys: intent, customerName, quantityLitres, amountRupees, priceRupees, bottleQty, date (YYYY-MM-DD), paymentMethod (cash|UPI|bank_transfer|other), area, phone.',
    `Command: "${transcript}"`,
  ].join('\n');

  let rawText = '';
  if (config.provider === 'gemini') {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${config.model}:generateContent?key=${config.apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(config.timeoutMs),
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 300 },
        }),
      },
    );
    if (!res.ok) throw new Error(`AI provider returned HTTP ${res.status}`);
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}';
  } else {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(config.timeoutMs),
      body: JSON.stringify({
        model: config.model,
        messages: [{ role: 'user', content: prompt }],
        response_format: { type: 'json_object' },
        max_tokens: 300,
      }),
    });
    if (!res.ok) throw new Error(`AI provider returned HTTP ${res.status}`);
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    rawText = data.choices?.[0]?.message?.content ?? '{}';
  }

  const parsedJson = JSON.parse(rawText);
  return extractedVoiceSchema.parse(parsedJson);
}

export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdmin();
    if (!getFeatureFlags().voiceEnabled) {
      throw new AppError(403, 'FEATURE_DISABLED', 'Voice entry is disabled');
    }
    await connectToDatabase();

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new AppError(400, 'BAD_REQUEST', 'Invalid JSON payload');
    }

    const { transcript } = voiceInterpretRequestSchema.parse(body);
    const today = getBusinessDate();
    const extracted = await extractWithAI(transcript, today);

    let customerMatches: CustomerMatch[] = [];
    if (extracted.customerName && extracted.intent !== 'PREPARE_CUSTOMER_CREATION') {
      const rx = new RegExp(extracted.customerName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      const docs = await Customer.find({ name: rx, isActive: true })
        .select('customerCode name area bottleBalance')
        .limit(5)
        .lean();
      customerMatches = docs.map(d => ({
        id: String(d._id),
        customerCode: d.customerCode,
        name: d.name,
        area: d.area || '',
        bottleBalance: d.bottleBalance,
      }));
    }

    const missingFields: string[] = [];
    if (extracted.intent !== 'PREPARE_CUSTOMER_CREATION' && extracted.intent !== 'UNKNOWN_INTENT') {
      if (!extracted.customerName) missingFields.push('customerName');
      else if (customerMatches.length === 0) missingFields.push('matchingCustomer');
    }
    if (extracted.intent === 'PREPARE_CUSTOMER_CREATION') {
      if (!extracted.customerName) missingFields.push('customerName');
      if (extracted.quantityLitres === undefined) missingFields.push('quantityLitres');
      if (extracted.priceRupees === undefined) missingFields.push('priceRupees');
    }
    if (extracted.intent === 'PREPARE_PAYMENT_ENTRY' && !extracted.amountRupees) {
      missingFields.push('amountRupees');
    }
    if (
      (extracted.intent === 'PREPARE_BOTTLE_ISSUE' || extracted.intent === 'PREPARE_BOTTLE_RETURN') &&
      !extracted.bottleQty
    ) {
      missingFields.push('bottleQty');
    }

    const requiresClarification =
      missingFields.length > 0 || customerMatches.length > 1 || extracted.intent === 'UNKNOWN_INTENT';

    let draftId: string | undefined;
    if (extracted.intent !== 'UNKNOWN_INTENT' && missingFields.length === 0) {
      draftId = `DRF-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
      const expiryMinutes = Number(process.env.VOICE_DRAFT_EXPIRY_MINUTES) || 10;
      await AIActionDraft.create({
        draftId,
        ownerId: admin.id,
        intent: extracted.intent,
        payload: {
          ...extracted,
          date: extracted.date || today,
          customerId: customerMatches.length === 1 ? customerMatches[0].id : undefined,
        },
        status: 'pending',
        idempotencyKey: draftId,
        expiresAt: new Date(Date.now() + expiryMinutes * 60 * 1000),
      });
    }

    const result: VoiceCommandResult = {
      requestId: `vc-${Date.now()}`,
      transcript,
      intent: extracted.intent,
      extractedFields: extracted,
      missingFields,
      customerMatches,
      requiresClarification,
      requiresConfirmation: Boolean(draftId),
      draftId,
      summaryText:
        extracted.intent === 'UNKNOWN_INTENT'
          ? 'Could not understand the command. Please try again or type your request.'
          : `${extracted.intent.replace('PREPARE_', '').replace(/_/g, ' ')}${extracted.customerName ? ` for ${extracted.customerName}` : ''}`,
    };

    return apiSuccess(result);
  } catch (err) {
    return handleApiError(err);
  }
}
