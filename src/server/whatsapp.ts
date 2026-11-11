import 'server-only';

// WhatsApp through Meta's Cloud API. A business may only start a conversation
// with an approved template, so every message here is one: the reminder and
// announcement templates are made in WhatsApp Manager, and each takes three
// body variables, {{1}} first name, {{2}} course title, {{3}} link.
const GRAPH = 'https://graph.facebook.com/v21.0';

export type WhatsAppKind = 'reminder' | 'announcement';

const templateFor = (kind: WhatsAppKind) =>
  (kind === 'reminder' ? process.env.WHATSAPP_TEMPLATE_REMINDER : process.env.WHATSAPP_TEMPLATE_ANNOUNCEMENT) || null;

export const whatsappReady = (kind: WhatsAppKind) => Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID && templateFor(kind));

/**
 * "+919876543210" from what a student typed: a 10-digit Indian mobile (with or
 * without 0/91 in front), or any number written with its + country code.
 * Null when it can't be a mobile number.
 */
export function normalizePhone(raw: string | null | undefined): string | null {
  const text = (raw ?? '').trim();
  const digits = text.replace(/\D/g, '');
  if (!digits) return null;
  if (text.startsWith('+')) return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null;
  const local = digits.replace(/^(0|91)(?=\d{10}$)/, '');
  return /^[6-9]\d{9}$/.test(local) ? `+91${local}` : null;
}

export async function sendWhatsApp(kind: WhatsAppKind, phone: string, params: [string, string, string]): Promise<{ ok: true } | { ok: false; error: string }> {
  const template = templateFor(kind);
  if (!template) return { ok: false, error: 'No template configured' };
  try {
    const res = await fetch(`${GRAPH}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: phone.replace(/^\+/, ''),
        type: 'template',
        template: {
          name: template,
          language: { code: process.env.WHATSAPP_TEMPLATE_LANG || 'en' },
          // WhatsApp refuses empty variables and newlines in them.
          components: [{ type: 'body', parameters: params.map((text) => ({ type: 'text', text: text.replace(/\s+/g, ' ').trim() || '-' })) }],
        },
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (res.ok) return { ok: true };
    const data = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    return { ok: false, error: `WhatsApp ${res.status}: ${data?.error?.message ?? res.statusText}`.slice(0, 300) };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'WhatsApp request failed' };
  }
}
