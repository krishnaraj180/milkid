import { logEvent } from '@/lib/logger';

export interface DeliveryResult {
  status: 'accepted' | 'failed';
  messageId?: string;
  error?: string;
}

export async function sendOwnerEmail(params: {
  to: string;
  subject: string;
  fileName: string;
  pdfBuffer: Buffer;
}): Promise<DeliveryResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;

  if (!apiKey || !from) {
    return { status: 'failed', error: 'Email provider not configured (RESEND_API_KEY / EMAIL_FROM)' };
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: params.subject,
        text:
          'Dear Business Owner,\n\nPlease find attached your requested Milkid Manager business report.\n\nThis document was automatically generated using your saved management records.\n\nRegards,\nMilkid Manager',
        attachments: [
          {
            filename: params.fileName,
            content: params.pdfBuffer.toString('base64'),
          },
        ],
      }),
    });

    const data = (await res.json()) as { id?: string; message?: string };
    if (!res.ok || !data.id) {
      logEvent('warn', 'owner_email.failed', { status: res.status });
      return { status: 'failed', error: data.message || 'Email provider rejected request' };
    }

    return { status: 'accepted', messageId: data.id };
  } catch (err) {
    logEvent('error', 'owner_email.error', {
      error: err instanceof Error ? err.message : 'Unknown error',
    });
    return { status: 'failed', error: 'Email delivery request failed' };
  }
}

export async function sendOwnerWhatsApp(params: {
  to: string;
  fileName: string;
  caption: string;
  pdfBuffer: Buffer;
}): Promise<DeliveryResult> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;

  if (!token || !phoneNumberId) {
    return {
      status: 'failed',
      error: 'WhatsApp Cloud API not configured (WHATSAPP_ACCESS_TOKEN / WHATSAPP_PHONE_NUMBER_ID)',
    };
  }

  try {
    const form = new FormData();
    form.append('messaging_product', 'whatsapp');
    form.append(
      'file',
      new Blob([new Uint8Array(params.pdfBuffer)], { type: 'application/pdf' }),
      params.fileName,
    );

    const mediaRes = await fetch(
      `https://graph.facebook.com/v21.0/${phoneNumberId}/media`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      },
    );

    const mediaData = (await mediaRes.json()) as { id?: string };
    if (!mediaRes.ok || !mediaData.id) {
      return { status: 'failed', error: 'WhatsApp media upload failed' };
    }

    const msgRes = await fetch(
      `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: params.to.replace(/^\+/, ''),
          type: 'document',
          document: {
            id: mediaData.id,
            filename: params.fileName,
            caption: params.caption,
          },
        }),
      },
    );

    const msgData = (await msgRes.json()) as { messages?: Array<{ id: string }> };
    const messageId = msgData.messages?.[0]?.id;
    if (!msgRes.ok || !messageId) {
      return { status: 'failed', error: 'WhatsApp document send failed' };
    }

    return { status: 'accepted', messageId };
  } catch (err) {
    logEvent('error', 'owner_whatsapp.error', {
      error: err instanceof Error ? err.message : 'Unknown error',
    });
    return { status: 'failed', error: 'WhatsApp delivery request failed' };
  }
}
