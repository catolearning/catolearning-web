import 'server-only';

// Email goes through Resend's HTTP API (no SDK needed). Without RESEND_API_KEY
// and EMAIL_FROM nothing is sent, and the Messages page says so.
const RESEND_URL = 'https://api.resend.com';
// Resend's batch endpoint takes at most 100 emails per call.
const BATCH = 100;

export const emailReady = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

export interface Email {
  to: string;
  subject: string;
  html: string;
  text: string;
  headers?: Record<string, string>;
}

type Result = { ok: true } | { ok: false; error: string };

const payload = (email: Email) => ({
  from: process.env.EMAIL_FROM,
  to: [email.to],
  subject: email.subject,
  html: email.html,
  text: email.text,
  ...(process.env.EMAIL_REPLY_TO && { reply_to: process.env.EMAIL_REPLY_TO }),
  ...(email.headers && { headers: email.headers }),
});

async function post(path: string, body: unknown): Promise<Result> {
  try {
    const res = await fetch(`${RESEND_URL}${path}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
    if (res.ok) return { ok: true };
    const data = (await res.json().catch(() => null)) as { message?: string } | null;
    return { ok: false, error: `Resend ${res.status}: ${data?.message ?? res.statusText}`.slice(0, 300) };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Email request failed' };
  }
}

export const sendEmail = (email: Email) => post('/emails', payload(email));

/** One result per email, in order. A failed batch fails each email in it. */
export async function sendEmails(emails: Email[]): Promise<Result[]> {
  const results: Result[] = [];
  for (let i = 0; i < emails.length; i += BATCH) {
    const chunk = emails.slice(i, i + BATCH);
    const result = await post('/emails/batch', chunk.map(payload));
    results.push(...chunk.map(() => result));
  }
  return results;
}
