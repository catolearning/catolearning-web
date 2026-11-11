import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { ApiError } from '@/api/errors';
import { formatCurrency } from '@/shared/lib/format';
import type { MessageChannel } from '@/generated/prisma/client';
import { prisma } from './db';
import { emailReady, sendEmail, sendEmails, type Email } from './email';
import { sendWhatsApp, whatsappReady } from './whatsapp';

// Messages to students. Receipts go to every buyer (they're part of the sale).
// Everything else, the unfinished-checkout reminder and course announcements,
// only goes to students who opted in (User.marketingOptIn), as India's DPDP
// Act and WhatsApp's rules require, and every such email has an unsubscribe link.
// Each attempt is logged in OutboundMessage for the admin Messages page.

const HOUR_MS = 60 * 60 * 1000;
/** A checkout left unpaid this long gets one reminder, if it's not older than REMIND_WITHIN. */
const REMIND_AFTER = 1 * HOUR_MS;
const REMIND_WITHIN = 48 * HOUR_MS;
const REMINDER_CHECK_MS = 10 * 60 * 1000;
const BRAND = 'CatoLearning';

const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');
const firstName = (name: string | null) => name?.trim().split(/\s+/)[0] || 'there';
const esc = (text: string) => text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

// Tagged so the Marketing report shows what each channel and message sold.
function courseLink(slug: string, channel: MessageChannel, medium: string, extra: Record<string, string> = {}) {
  const url = new URL(`/course/${slug}`, siteUrl());
  url.search = new URLSearchParams({ utm_source: channel, utm_medium: medium, ...extra }).toString();
  return url.toString();
}

// ---- Unsubscribe ------------------------------------------------------------

const unsubscribeToken = (userId: string) =>
  createHmac('sha256', process.env.AUTH_SECRET ?? '').update(`unsubscribe:${userId}`).digest('base64url');

export function isValidUnsubscribe(userId: string, token: string) {
  const expected = Buffer.from(unsubscribeToken(userId));
  const given = Buffer.from(token);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

const unsubscribeLinks = (userId: string) => {
  const query = new URLSearchParams({ u: userId, t: unsubscribeToken(userId) }).toString();
  return { page: `${siteUrl()}/unsubscribe?${query}`, oneClick: `${siteUrl()}/api/unsubscribe?${query}` };
};

// ---- Email layout -----------------------------------------------------------

function emailHtml(paragraphs: string[], button?: { label: string; href: string }, unsubscribe?: string) {
  const p = (html: string) => `<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#1f2937">${html}</p>`;
  return `<!doctype html><html><body style="margin:0;background:#f3f4f6;font-family:Arial,Helvetica,sans-serif">
<div style="max-width:560px;margin:0 auto;padding:24px 16px">
<div style="background:#ffffff;border-radius:12px;padding:28px 24px">
<p style="margin:0 0 20px;font-size:20px;font-weight:700;color:#1d4ed8">${BRAND}</p>
${paragraphs.map(p).join('\n')}
${button ? `<p style="margin:24px 0"><a href="${esc(button.href)}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600">${esc(button.label)}</a></p>` : ''}
</div>
${unsubscribe ? `<p style="margin:16px 0 0;font-size:12px;color:#6b7280;text-align:center">You get these because you asked for course updates. <a href="${esc(unsubscribe)}" style="color:#6b7280">Unsubscribe</a></p>` : ''}
</div></body></html>`;
}

/** Marketing emails carry the one-click unsubscribe headers Gmail and Yahoo require of bulk senders. */
function marketingEmail(userId: string, to: string, subject: string, paragraphs: string[], button: { label: string; href: string }): Email {
  const links = unsubscribeLinks(userId);
  return {
    to,
    subject,
    html: emailHtml(paragraphs.map(esc), button, links.page),
    text: `${paragraphs.join('\n\n')}\n\n${button.label}: ${button.href}\n\nUnsubscribe: ${links.page}`,
    headers: { 'List-Unsubscribe': `<${links.oneClick}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
  };
}

type LogRow = {
  channel: MessageChannel;
  kind: string;
  status: 'sent' | 'failed' | 'skipped';
  to?: string;
  error?: string | null;
  userId?: string | null;
  paymentId?: string | null;
  courseId?: string | null;
};
const log = (rows: LogRow[]) => (rows.length ? prisma.outboundMessage.createMany({ data: rows }).catch((e) => console.error('message log failed', e)) : undefined);
const outcome = (result: { ok: true } | { ok: false; error: string }) => (result.ok ? { status: 'sent' as const } : { status: 'failed' as const, error: result.error });

// ---- Receipts ---------------------------------------------------------------

/** The paid course's receipt, sent once per payment. Never throws: call it without awaiting. */
export async function sendReceipt(paymentId: string) {
  try {
    if (!emailReady()) return;
    // Claimed first, so the checkout callback and the webhook can't both send it.
    const claimed = await prisma.payment.updateMany({ where: { id: paymentId, status: 'paid', receiptSentAt: null }, data: { receiptSentAt: new Date() } });
    if (!claimed.count) return;
    const payment = await prisma.payment.findUnique({ where: { id: paymentId }, include: { student: true, course: true } });
    if (!payment?.student || !payment.course) return;
    const { student, course } = payment;
    const lines = [
      `Hi ${firstName(student.name)},`,
      `Thank you for enrolling in ${course.courseTitle}. Your payment went through and the course is ready in My Enrollments.`,
      `Amount paid: ${formatCurrency(payment.amount)}${payment.couponCode ? ` (coupon ${payment.couponCode})` : ''}`,
      `Payment ID: ${payment.razorpayPaymentId ?? payment.id}`,
      `Date: ${payment.createdAt.toLocaleDateString('en-IN')}`,
    ];
    const href = `${siteUrl()}/my-enrollments`;
    const result = await sendEmail({
      to: student.email,
      subject: `Your receipt for ${course.courseTitle}`,
      html: emailHtml(lines.map(esc), { label: 'Start learning', href }),
      text: `${lines.join('\n')}\n\nStart learning: ${href}`,
    });
    await log([{ channel: 'email', kind: 'receipt', to: student.email, userId: student.id, paymentId, courseId: course.id, ...outcome(result) }]);
  } catch (error) {
    console.error('receipt failed', error);
  }
}

// ---- Unfinished checkouts ---------------------------------------------------

async function remind(payment: { id: string; studentId: string; courseId: string }) {
  const [student, course] = await Promise.all([
    prisma.user.findUnique({ where: { id: payment.studentId } }),
    prisma.course.findUnique({ where: { id: payment.courseId } }),
  ]);
  if (!student || !course) return;
  const link = (channel: MessageChannel) => courseLink(course.slug, channel, 'reminder', { utm_campaign: 'checkout-reminder' });
  const rows: LogRow[] = [];
  const base = { kind: 'checkout_reminder', userId: student.id, paymentId: payment.id, courseId: course.id };

  if (emailReady()) {
    const email = marketingEmail(
      student.id,
      student.email,
      `Still thinking about ${course.courseTitle}?`,
      [
        `Hi ${firstName(student.name)},`,
        `You started enrolling in ${course.courseTitle} but the payment wasn't completed. If something went wrong at checkout, you can pick up where you left off.`,
        'If you have a question about the course, just reply to this email.',
      ],
      { label: 'Finish enrolling', href: link('email') }
    );
    rows.push({ channel: 'email', to: student.email, ...base, ...outcome(await sendEmail(email)) });
  }
  if (whatsappReady('reminder')) {
    rows.push(
      student.phone
        ? { channel: 'whatsapp', to: student.phone, ...base, ...outcome(await sendWhatsApp('reminder', student.phone, [firstName(student.name), course.courseTitle, link('whatsapp')])) }
        : { channel: 'whatsapp', ...base, status: 'skipped', error: 'No phone number' }
    );
  }
  await log(rows);
}

/** For the admin's "Send reminder" button: one unpaid checkout, now. */
export async function sendCheckoutReminder(paymentId: string) {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId }, include: { student: true } });
  if (!payment?.studentId || !payment.courseId || !payment.student) throw new ApiError(404, 'Checkout not found');
  if (payment.status !== 'pending' && payment.status !== 'failed') throw new ApiError(409, 'This checkout is no longer unpaid');
  if (!payment.student.marketingOptIn) throw new ApiError(400, "This student hasn't asked for updates. Contact them yourself instead.");
  if (!emailReady() && !whatsappReady('reminder')) throw new ApiError(503, 'Email and WhatsApp are not set up');
  if (await prisma.enrollment.findUnique({ where: { studentId_courseId: { studentId: payment.studentId, courseId: payment.courseId } } })) {
    throw new ApiError(409, 'The student has enrolled since');
  }
  await prisma.payment.updateMany({ where: { studentId: payment.studentId, courseId: payment.courseId, status: { in: ['pending', 'failed'] } }, data: { reminderSentAt: new Date() } });
  await remind({ id: payment.id, studentId: payment.studentId, courseId: payment.courseId });
}

let lastReminderCheck = 0;

// Runs after requests (like the Bin purge), at most every 10 minutes, so there's
// no cron job: opted-in students with a checkout left unpaid for an hour get one
// reminder per course, unless they've enrolled meanwhile.
export function sendRemindersSoon() {
  const now = Date.now();
  if (now - lastReminderCheck < REMINDER_CHECK_MS || (!emailReady() && !whatsappReady('reminder'))) return;
  lastReminderCheck = now;
  void (async () => {
    const due = await prisma.payment.findMany({
      where: {
        status: { in: ['pending', 'failed'] },
        reminderSentAt: null,
        createdAt: { gte: new Date(now - REMIND_WITHIN), lte: new Date(now - REMIND_AFTER) },
        student: { marketingOptIn: true },
        courseId: { not: null },
      },
      orderBy: { createdAt: 'desc' },
      take: 25,
      select: { id: true, studentId: true, courseId: true },
    });
    for (const payment of due) {
      if (!payment.studentId || !payment.courseId) continue;
      const pair = { studentId: payment.studentId, courseId: payment.courseId };
      // Claims every unpaid row for this student and course, so one reminder covers repeated tries.
      const claimed = await prisma.payment.updateMany({ where: { ...pair, status: { in: ['pending', 'failed'] }, reminderSentAt: null }, data: { reminderSentAt: new Date() } });
      if (!claimed.count) continue;
      if (await prisma.enrollment.findUnique({ where: { studentId_courseId: pair } })) continue;
      await remind({ id: payment.id, ...pair });
    }
  })().catch((error) => console.error('checkout reminders failed', error));
}

// ---- Announcements ----------------------------------------------------------

/** How long after one announcement of a course another is refused, against double clicks. */
const ANNOUNCE_GAP_MS = 10 * 60 * 1000;
// Courses being announced right now (their log rows are written when sending ends).
const announcing = new Set<string>();

// Tells opted-in students who don't have the course about it. Answers with the
// number of recipients at once and sends in the background.
export async function announceCourse({ courseId, couponCode, email, whatsapp }: { courseId: string; couponCode: string | null; email: boolean; whatsapp: boolean }) {
  const course = await prisma.course.findUnique({ where: { id: courseId } });
  if (!course || (!course.isPublished && !course.isComingSoon)) throw new ApiError(400, 'Announce a published or coming-soon course');
  const useEmail = email && emailReady();
  const useWhatsApp = whatsapp && whatsappReady('announcement');
  if (!useEmail && !useWhatsApp) throw new ApiError(503, 'Pick a channel that is set up');
  if (couponCode) {
    const coupon = await prisma.coupon.findUnique({ where: { code: couponCode } });
    if (!coupon?.isActive || coupon.ownerId || coupon.referrerId) throw new ApiError(400, `${couponCode} isn't an active campaign coupon`);
    if (coupon.expiresAt && coupon.expiresAt < new Date()) throw new ApiError(400, `${couponCode} has expired`);
  }
  const recent = await prisma.outboundMessage.count({ where: { kind: 'announcement', courseId, createdAt: { gte: new Date(Date.now() - ANNOUNCE_GAP_MS) } } });
  if (recent || announcing.has(courseId)) throw new ApiError(409, 'This course was announced a few minutes ago');

  const students = await prisma.user.findMany({
    where: { role: 'student', marketingOptIn: true, enrollments: { none: { courseId } } },
    select: { id: true, name: true, email: true, phone: true },
  });
  if (!students.length) throw new ApiError(400, 'No opted-in students without this course yet');

  const link = (channel: MessageChannel) => courseLink(course.slug, channel, 'announcement', { utm_campaign: course.slug, ...(couponCode && { coupon: couponCode }) });
  const offer = couponCode ? ` Use code ${couponCode} at checkout for a discount.` : '';
  const base = { kind: 'announcement', courseId };

  announcing.add(courseId);
  void (async () => {
    if (useEmail) {
      const emails = students.map((s) =>
        marketingEmail(
          s.id,
          s.email,
          course.isComingSoon ? `Coming soon: ${course.courseTitle}` : `New course: ${course.courseTitle}`,
          [`Hi ${firstName(s.name)},`, `${course.courseTitle} is ${course.isComingSoon ? 'coming soon' : 'now open'} on ${BRAND}.${offer}`],
          { label: 'See the course', href: link('email') }
        )
      );
      const results = await sendEmails(emails);
      await log(students.map((s, i) => ({ channel: 'email', to: s.email, userId: s.id, ...base, ...outcome(results[i]) })));
    }
    if (useWhatsApp) {
      const rows: LogRow[] = [];
      for (const s of students) {
        rows.push(
          s.phone
            ? { channel: 'whatsapp', to: s.phone, userId: s.id, ...base, ...outcome(await sendWhatsApp('announcement', s.phone, [firstName(s.name), course.courseTitle, link('whatsapp')])) }
            : { channel: 'whatsapp', userId: s.id, ...base, status: 'skipped', error: 'No phone number' }
        );
      }
      await log(rows);
    }
  })()
    .catch((error) => console.error('announcement failed', error))
    .finally(() => announcing.delete(courseId));

  return { recipients: students.length };
}

export const channelStatus = () => ({
  email: emailReady(),
  whatsappReminder: whatsappReady('reminder'),
  whatsappAnnouncement: whatsappReady('announcement'),
});
