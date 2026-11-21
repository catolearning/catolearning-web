import 'server-only';
import { ApiError } from '@/api/errors';
import { COMPANY, whatsappLink } from '@/features/legal/lib/company';
import type { MessageTemplate, TemplateFields, TemplateKind, TemplateVariable } from '@/features/marketing/types';
import { prisma } from './db';
import type { Email } from './email';

// The emails the site sends: their default wording, the placeholders each can use, and the one
// layout they all share. Admins reword them on the Email Templates page (MessageTemplate rows);
// the details boxes (order summary, start time) and links stay in code, so a typo can't break them.

const BRAND = 'catolearning';
export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');

interface KindInfo {
  label: string;
  sentWhen: string;
  isMarketing: boolean;
  variables: TemplateVariable[];
  defaults: TemplateFields;
}

const NAME: TemplateVariable = { key: 'name', label: 'First name', sample: 'Anjali' };
/** The admin it goes to, in emails to admins. */
const ADMIN_NAME: TemplateVariable = { key: 'name', label: 'Admin’s first name', sample: 'Priya' };

export const TEMPLATE_KINDS: Record<TemplateKind, KindInfo> = {
  receipt: {
    label: 'Payment receipt',
    sentWhen: 'To every buyer, once, right after a payment goes through.',
    isMarketing: false,
    variables: [
      NAME,
      { key: 'product', label: 'What they bought', sample: 'UGC NET/JRF Economics' },
      { key: 'access', label: 'Where to find it', sample: 'The course is ready for you in My learning.' },
      { key: 'amount', label: 'Amount paid', sample: '₹8,000' },
      { key: 'paymentId', label: 'Payment ID', sample: 'pay_Q2x8LkT3mN9a' },
      { key: 'date', label: 'Date', sample: '15/11/2026' },
    ],
    defaults: {
      subject: 'Your receipt for {{product}}',
      preheader: 'Payment received. {{access}}',
      heading: 'Payment successful',
      body: 'Hi {{name}},\n\nThank you for joining {{product}}. Your payment went through. {{access}}\n\nKeep this email as your receipt. If anything looks wrong, just reply and we’ll sort it out.',
      buttonLabel: 'Start now',
    },
  },
  checkout_reminder: {
    label: 'Checkout reminder',
    sentWhen: 'Once, an hour after an opted-in student leaves checkout without paying (or when you press Send reminder on Follow-ups).',
    isMarketing: true,
    variables: [NAME, { key: 'product', label: 'What they were buying', sample: 'UGC NET/JRF Economics' }],
    defaults: {
      subject: 'Your checkout for {{product}} is saved',
      preheader: 'Pick up where you left off whenever you’re ready.',
      heading: 'Finish where you left off',
      body: 'Hi {{name}},\n\nYou started checking out {{product}}, but the payment didn’t go through. If something went wrong, you can finish in a minute from the button below.\n\nHave a question before you decide? Just reply to this email or message us on WhatsApp. We’re happy to help.',
      buttonLabel: 'Finish checkout',
    },
  },
  announcement: {
    label: 'Course announcement',
    sentWhen: 'When you announce a course from Messages, to opted-in students who don’t have it.',
    isMarketing: true,
    variables: [
      NAME,
      { key: 'course', label: 'Course', sample: 'Kerala SET Economics' },
      { key: 'status', label: '“is now open” or “is coming soon”', sample: 'is now open' },
      { key: 'offer', label: 'Coupon sentence (empty without a coupon)', sample: 'Use code SET500 at checkout for a discount.' },
    ],
    defaults: {
      subject: '{{course}} {{status}} on catolearning',
      preheader: 'See the syllabus, lessons and price on the course page.',
      heading: '{{course}} {{status}}',
      body: 'Hi {{name}},\n\n{{course}} {{status}} on catolearning. {{offer}}\n\nSee everything it covers, lesson by lesson, on the course page.',
      buttonLabel: 'See the course',
    },
  },
  live_reminder: {
    label: 'Live test reminder',
    sentWhen: 'In the hour before a live mock test, to students who tapped “Remind me”.',
    isMarketing: false,
    variables: [
      NAME,
      { key: 'liveTest', label: 'Live test', sample: 'UGC NET Paper 1 – Live Test 3' },
      { key: 'time', label: 'Start time', sample: '10:00 am' },
      { key: 'entryMinutes', label: 'Minutes entry stays open', sample: '15' },
    ],
    defaults: {
      subject: 'Starting soon: {{liveTest}}',
      preheader: 'It starts at {{time}} today. Here’s your link.',
      heading: '{{liveTest}} starts at {{time}}',
      body: 'Hi {{name}},\n\nYou asked us to remind you: {{liveTest}} starts today at {{time}}.\n\nJoin from the button below once it begins. Entry closes {{entryMinutes}} minutes after the start, and everyone finishes at the same time, just like the real exam.\n\nYou’ll see your score and answers as soon as you submit, and your rank when the live test ends. All the best!',
      buttonLabel: 'Open the live test',
    },
  },
  enrollment_alert: {
    label: 'New enrollment (to admins)',
    sentWhen: 'To admins set to “Instantly” under Staff & roles → Enrollment emails, each time a student enrolls.',
    isMarketing: false,
    variables: [
      ADMIN_NAME,
      { key: 'student', label: 'Student', sample: 'Anjali Menon' },
      { key: 'product', label: 'What they bought', sample: 'UGC NET/JRF Economics' },
      { key: 'amount', label: 'Amount paid', sample: '₹8,000' },
    ],
    defaults: {
      subject: 'New enrollment: {{student}} in {{product}}',
      preheader: '{{amount}} · {{product}}',
      heading: '{{student}} enrolled',
      body: 'Hi {{name}},\n\n{{student}} just enrolled in {{product}} ({{amount}}). The details are below.',
      buttonLabel: 'Open Payments',
    },
  },
  enrollment_digest: {
    label: 'Daily enrollment summary (to admins)',
    sentWhen: 'Around 8 pm India time, to admins set to “Daily summary”, when there were enrollments that day.',
    isMarketing: false,
    variables: [
      ADMIN_NAME,
      { key: 'count', label: 'How many, in words', sample: '3 new enrollments' },
      { key: 'total', label: 'Amount paid in all', sample: '₹19,500' },
      { key: 'date', label: 'Date', sample: '18/11/2026' },
    ],
    defaults: {
      subject: '{{count}} today on catolearning',
      preheader: '{{total}} in all on {{date}}',
      heading: '{{count}} today',
      body: 'Hi {{name}},\n\nHere’s who enrolled since the last summary, {{total}} in all.',
      buttonLabel: 'Open Enrollments',
    },
  },
};

export const isTemplateKind = (kind: string): kind is TemplateKind => kind in TEMPLATE_KINDS;

const FIELD_NAMES: Record<keyof TemplateFields, string> = { subject: 'Subject', preheader: 'Preview line', heading: 'Heading', body: 'Message', buttonLabel: 'Button' };

/** Placeholders not available for this kind of email, by field, so a typo is caught on save. */
export function checkPlaceholders(kind: TemplateKind, fields: TemplateFields) {
  const known = new Set(TEMPLATE_KINDS[kind].variables.map((v) => v.key));
  for (const [field, value] of Object.entries(fields) as [keyof TemplateFields, string][]) {
    for (const [, key] of value.matchAll(/\{\{\s*([^}]*?)\s*\}\}/g)) {
      if (!known.has(key)) throw new ApiError(400, `${FIELD_NAMES[field]}: {{${key}}} isn't available in this email. Use ${[...known].map((k) => `{{${k}}}`).join(', ')}`);
    }
  }
}

/** The wording in use: the admin's, or the default. */
export async function templateFor(kind: TemplateKind): Promise<TemplateFields> {
  const row = await prisma.messageTemplate.findUnique({ where: { kind } });
  return row ?? TEMPLATE_KINDS[kind].defaults;
}

export async function listTemplates(): Promise<MessageTemplate[]> {
  const rows = new Map((await prisma.messageTemplate.findMany()).map((r) => [r.kind, r]));
  return (Object.entries(TEMPLATE_KINDS) as [TemplateKind, KindInfo][]).map(([kind, info]) => {
    const row = rows.get(kind);
    return {
      kind,
      label: info.label,
      sentWhen: info.sentWhen,
      isMarketing: info.isMarketing,
      variables: info.variables,
      defaults: info.defaults,
      fields: row ? { subject: row.subject, preheader: row.preheader, heading: row.heading, body: row.body, buttonLabel: row.buttonLabel } : info.defaults,
      updatedAt: row ? row.updatedAt.toISOString() : null,
    };
  });
}

// ---- Rendering ------------------------------------------------------------------

const esc = (text: string) => text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const fill = (text: string, vars: Record<string, string>) =>
  text
    .replace(/\{\{\s*([^}]*?)\s*\}\}/g, (_, key: string) => vars[key] ?? '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/ +([.,!?])/g, '$1')
    .trim();

export interface EmailParts {
  kind: TemplateKind;
  fields: TemplateFields;
  vars: Record<string, string>;
  button: { href: string };
  /** A summary box under the message, e.g. the order details. */
  details?: [string, string][];
  /** Marketing emails: the unsubscribe page and its one-click address. */
  unsubscribe?: { page: string; oneClick: string };
}

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

/** The email as sent: subject, HTML (tables and inline styles, which every mail app understands) and plain text. */
export function renderEmail(to: string, parts: EmailParts): Email {
  const { fields, vars } = parts;
  const subject = fill(fields.subject, vars);
  const preheader = fill(fields.preheader, vars);
  const heading = fill(fields.heading, vars);
  const label = fill(fields.buttonLabel, vars) || 'Open';
  const paragraphs = fields.body
    .split(/\n\s*\n/)
    .map((p) => fill(p, vars))
    .filter(Boolean);
  const href = parts.button.href;
  const site = siteUrl();
  const whatsapp = COMPANY.whatsapp ? whatsappLink() : null;

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${esc(subject)}</title>
</head>
<body style="margin:0;padding:0;background:#eef2f7;-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#eef2f7">${esc(preheader)}${'&#8204;&nbsp;'.repeat(40)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#eef2f7">
<tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px">
<tr><td style="padding:0 8px 18px">
<a href="${esc(site)}" style="font-family:${FONT};font-size:26px;font-weight:800;letter-spacing:-0.5px;color:#1d4ed8;text-decoration:none"><img src="${esc(site)}/assets/brand/logo-email.png" width="32" height="32" alt="" style="display:inline-block;width:32px;height:32px;border:0;border-radius:8px;vertical-align:-6px;margin-right:8px">catolearning</a>
</td></tr>
<tr><td style="background:#ffffff;border-radius:16px;border:1px solid #e2e8f0;overflow:hidden">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
<tr><td style="height:6px;background:#2563eb;background-image:linear-gradient(90deg,#1d4ed8,#38bdf8);font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="padding:36px 32px 32px;font-family:${FONT}">
${heading ? `<h1 style="margin:0 0 20px;font-size:24px;line-height:1.3;font-weight:700;color:#0f172a">${esc(heading)}</h1>` : ''}
${paragraphs.map((p) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.65;color:#334155">${esc(p).replace(/\n/g, '<br>')}</p>`).join('\n')}
${
  parts.details?.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 8px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px">
${parts.details
  .map(
    ([k, v], i) =>
      `<tr><td style="padding:12px 16px;font-size:14px;color:#64748b;${i ? 'border-top:1px solid #e2e8f0;' : ''}">${esc(k)}</td><td align="right" style="padding:12px 16px;font-size:14px;font-weight:600;color:#0f172a;${i ? 'border-top:1px solid #e2e8f0;' : ''}">${esc(v)}</td></tr>`
  )
  .join('\n')}
</table>`
    : ''
}
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0 8px">
<tr><td align="center" bgcolor="#2563eb" style="border-radius:10px">
<a href="${esc(href)}" style="display:inline-block;padding:15px 30px;font-family:${FONT};font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:10px">${esc(label)} &rarr;</a>
</td></tr>
</table>
<p style="margin:16px 0 0;font-size:13px;line-height:1.5;color:#64748b">Button not working? Open this link: <a href="${esc(href)}" style="color:#1d4ed8;word-break:break-all">${esc(href)}</a></p>
</td></tr>
</table>
</td></tr>
<tr><td style="padding:24px 16px 8px;font-family:${FONT};font-size:13px;line-height:1.6;color:#64748b;text-align:center">
Questions? Just reply to this email${whatsapp ? ` or <a href="${esc(whatsapp)}" style="color:#1d4ed8">message us on WhatsApp</a>` : ''}.<br>
${esc(BRAND)} · ${esc(COMPANY.address)}
${parts.unsubscribe ? `<br><br>You’re getting this because you asked for course updates. <a href="${esc(parts.unsubscribe.page)}" style="color:#64748b;text-decoration:underline">Unsubscribe</a>` : ''}
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;

  const text = [
    heading,
    ...paragraphs,
    ...(parts.details ?? []).map(([k, v]) => `${k}: ${v}`),
    `${label}: ${href}`,
    `Questions? Just reply to this email.`,
    ...(parts.unsubscribe ? [`Unsubscribe: ${parts.unsubscribe.page}`] : []),
  ]
    .filter(Boolean)
    .join('\n\n');

  return {
    to,
    subject,
    html,
    text,
    ...(parts.unsubscribe && { headers: { 'List-Unsubscribe': `<${parts.unsubscribe.oneClick}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } }),
  };
}

/** Sample details for previews and test emails. */
export const SAMPLE_DETAILS: Partial<Record<TemplateKind, [string, string][]>> = {
  receipt: [
    ['Course', 'UGC NET/JRF Economics'],
    ['Amount paid', '₹8,000'],
    ['Payment ID', 'pay_Q2x8LkT3mN9a'],
    ['Date', '15/11/2026'],
  ],
  live_reminder: [
    ['Starts', 'Today, 10:00 am'],
    ['Entry closes', '15 minutes after the start'],
  ],
  enrollment_alert: [
    ['Student', 'Anjali Menon'],
    ['Email', 'anjali@example.com'],
    ['Phone', '+91 98470 12345'],
    ['Other numbers', 'Mother: +91 94470 67890'],
    ['Course', 'UGC NET/JRF Economics'],
    ['Amount paid', '₹8,000 (coupon SET500)'],
    ['Came from', 'instagram · june-launch'],
    ['How', 'Online checkout'],
  ],
  enrollment_digest: [
    ['Anjali Menon · +91 98470 12345', 'UGC NET/JRF Economics · ₹8,000'],
    ['Rahul K.', 'Kerala SET Economics · ₹6,500'],
    ['Fathima S.', 'UGC NET Paper 1 Test Series · ₹5,000'],
  ],
};

/** A preview (or test email) of a wording with sample values. */
export function sampleEmail(kind: TemplateKind, fields: TemplateFields, to = 'preview@example.com') {
  const info = TEMPLATE_KINDS[kind];
  return renderEmail(to, {
    kind,
    fields,
    vars: Object.fromEntries(info.variables.map((v) => [v.key, v.sample])),
    button: { href: `${siteUrl()}/` },
    details: SAMPLE_DETAILS[kind],
    ...(info.isMarketing && { unsubscribe: { page: `${siteUrl()}/unsubscribe`, oneClick: `${siteUrl()}/api/unsubscribe` } }),
  });
}
