import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { ApiError } from '@/api/errors';
import { formatCurrency } from '@/shared/lib/format';
import type { MessageChannel, Prisma } from '@/generated/prisma/client';
import { idList, prisma } from './db';
import { ownedLiveSeriesIds, ownedSeriesIds } from './mockTestAccess';
import { ownedMaterialIds } from './studyMaterials';
import { emailReady, sendEmail, sendEmails, type Email } from './email';
import { renderEmail, siteUrl, templateFor } from './emailTemplates';
import { normalizePhone, sendWhatsApp, whatsappReady } from './whatsapp';
import { otherPhonesOf } from './phones';
import { activeEnrollment } from './validity';
import { firstName } from '@/shared/lib/names';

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

const greetName = (name: string | null) => firstName(name) || 'there';

// Tagged so the Marketing report shows what each channel and message sold.
function pageLink(path: string, channel: MessageChannel, medium: string, extra: Record<string, string> = {}) {
  const url = new URL(path, siteUrl());
  url.search = new URLSearchParams({ utm_source: channel, utm_medium: medium, ...extra }).toString();
  return url.toString();
}
const courseLink = (slug: string, channel: MessageChannel, medium: string, extra: Record<string, string> = {}) =>
  pageLink(`/course/${slug}`, channel, medium, extra);

type ProductRef = { courseId: string | null; bundleId: string | null; testSeriesId?: string | null; liveSeriesId?: string | null; studyMaterialId?: string | null };
type Product = {
  title: string;
  path: string;
  courseId: string | null;
  bundleId: string | null;
  courseIds: string[];
  series?: { id: string; courseIds: Prisma.JsonValue };
  liveSeries?: { id: string; courseIds: Prisma.JsonValue; price: number };
  material?: { id: string; courseIds: Prisma.JsonValue };
};

// What a payment was for: a course, a bundle (with the courses it gives), a (live) test series or a study material.
async function productOf(payment: ProductRef & { bundleCourseIds?: Prisma.JsonValue | null }): Promise<Product | null> {
  if (payment.courseId) {
    const course = await prisma.course.findUnique({ where: { id: payment.courseId }, select: { id: true, courseTitle: true, slug: true } });
    return course && { title: course.courseTitle, path: `/course/${course.slug}`, courseId: course.id, bundleId: null, courseIds: [course.id] };
  }
  if (payment.testSeriesId) {
    const series = await prisma.testSeries.findUnique({ where: { id: payment.testSeriesId }, select: { id: true, title: true, slug: true, courseIds: true } });
    return series && { title: series.title, path: `/mock-tests/series/${series.slug}`, courseId: null, bundleId: null, courseIds: [], series };
  }
  if (payment.liveSeriesId) {
    const live = await prisma.liveSeries.findUnique({ where: { id: payment.liveSeriesId }, select: { id: true, title: true, slug: true, courseIds: true, price: true } });
    return live && { title: live.title, path: `/mock-tests/live-series/${live.slug}`, courseId: null, bundleId: null, courseIds: [], liveSeries: live };
  }
  if (payment.studyMaterialId) {
    const material = await prisma.studyMaterial.findUnique({ where: { id: payment.studyMaterialId }, select: { id: true, title: true, slug: true, courseIds: true } });
    return material && { title: material.title, path: `/study-materials/${material.slug}`, courseId: null, bundleId: null, courseIds: [], material };
  }
  if (!payment.bundleId) return null;
  const bundle = await prisma.bundle.findUnique({ where: { id: payment.bundleId }, select: { id: true, title: true, slug: true, courseIds: true } });
  return bundle && { title: bundle.title, path: `/bundles/${bundle.slug}`, courseId: null, bundleId: bundle.id, courseIds: idList(bundle.courseIds) };
}

/** Whether the student already has what a product gives (every course of it, or the series). */
async function hasAll(studentId: string, product: Product) {
  if (product.series) return (await ownedSeriesIds(studentId, [product.series])).size > 0;
  if (product.liveSeries) return (await ownedLiveSeriesIds(studentId, [product.liveSeries])).size > 0;
  if (product.material) return (await ownedMaterialIds(studentId, [product.material])).size > 0;
  return (await prisma.enrollment.count({ where: { studentId, courseId: { in: product.courseIds }, ...activeEnrollment() } })) === product.courseIds.length;
}
/** Opened from its own page (tests, materials) rather than My Enrollments. */
const isTest = (product: Product) => Boolean(product.series || product.liveSeries || product.material);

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

// ---- Email ---------------------------------------------------------------------

/** A marketing email's unsubscribe links (the page, and the one-click address Gmail and Yahoo require). */
const marketingLinks = (userId: string) => unsubscribeLinks(userId);

type LogRow = {
  channel: MessageChannel;
  kind: string;
  status: 'sent' | 'failed' | 'skipped';
  to?: string;
  error?: string | null;
  userId?: string | null;
  paymentId?: string | null;
  courseId?: string | null;
  bundleId?: string | null;
  /** The email as sent, for the admin's Messages page. */
  subject?: string;
  html?: string;
};
const sentAs = (email: Email) => ({ subject: email.subject, html: email.html });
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
    const payment = await prisma.payment.findUnique({ where: { id: paymentId }, include: { student: true } });
    const product = payment && (await productOf(payment));
    if (!payment?.student || !product) return;
    const { student } = payment;
    const access = product.material
      ? 'Every PDF in it is ready for you to read on its page.'
      : product.liveSeries
        ? 'You can join its live tests from the live series page.'
        : product.series
          ? 'Every test in the series is ready for you to take.'
          : product.bundleId
            ? `Its ${product.courseIds.length} courses are ready for you in My Enrollments.`
            : 'The course is ready for you in My Enrollments.';
    const amount = `${formatCurrency(payment.amount)}${payment.couponCode ? ` (coupon ${payment.couponCode})` : ''}`;
    const paymentRef = payment.razorpayPaymentId ?? payment.id;
    const date = payment.createdAt.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' });
    const kindLabel = product.material ? 'Study material' : product.liveSeries ? 'Live test series' : product.series ? 'Test series' : product.bundleId ? 'Bundle' : 'Course';
    const email = renderEmail(student.email, {
      kind: 'receipt',
      fields: await templateFor('receipt'),
      vars: { name: greetName(student.name), product: product.title, access, amount, paymentId: paymentRef, date },
      button: { href: isTest(product) ? `${siteUrl()}${product.path}` : `${siteUrl()}/my-enrollments` },
      details: [
        [kindLabel, product.title],
        ['Amount paid', amount],
        ['Payment ID', paymentRef],
        ['Date', date],
      ],
    });
    const result = await sendEmail(email);
    await log([{ channel: 'email', kind: 'receipt', to: student.email, userId: student.id, paymentId, courseId: product.courseId, bundleId: product.bundleId, ...sentAs(email), ...outcome(result) }]);
  } catch (error) {
    console.error('receipt failed', error);
  }
}

// ---- Unfinished checkouts ---------------------------------------------------

type Unpaid = ProductRef & { id: string; studentId: string };

async function remind(payment: Unpaid) {
  const [student, product] = await Promise.all([prisma.user.findUnique({ where: { id: payment.studentId } }), productOf(payment)]);
  if (!student || !product) return;
  const link = (channel: MessageChannel) => pageLink(product.path, channel, 'reminder', { utm_campaign: 'checkout-reminder' });
  const rows: LogRow[] = [];
  const base = { kind: 'checkout_reminder', userId: student.id, paymentId: payment.id, courseId: product.courseId, bundleId: product.bundleId };

  if (emailReady()) {
    const email = renderEmail(student.email, {
      kind: 'checkout_reminder',
      fields: await templateFor('checkout_reminder'),
      vars: { name: greetName(student.name), product: product.title },
      button: { href: link('email') },
      unsubscribe: marketingLinks(student.id),
    });
    rows.push({ channel: 'email', to: student.email, ...base, ...sentAs(email), ...outcome(await sendEmail(email)) });
  }
  if (whatsappReady('reminder')) {
    rows.push(
      student.phone
        ? { channel: 'whatsapp', to: student.phone, ...base, ...outcome(await sendWhatsApp('reminder', student.phone, [greetName(student.name), product.title, link('whatsapp')])) }
        : { channel: 'whatsapp', ...base, status: 'skipped', error: 'No phone number' }
    );
  }
  await log(rows);
}

/** Every unpaid try at the same course, bundle or test series by this student. */
const sameProduct = (p: Unpaid) => ({
  studentId: p.studentId,
  status: { in: ['pending' as const, 'failed' as const] },
  courseId: p.courseId,
  bundleId: p.bundleId,
  testSeriesId: p.testSeriesId ?? null,
  liveSeriesId: p.liveSeriesId ?? null,
  studyMaterialId: p.studyMaterialId ?? null,
});
const unpaidOf = (p: ProductRef & { id: string; studentId: string }): Unpaid => ({
  id: p.id,
  studentId: p.studentId,
  courseId: p.courseId,
  bundleId: p.bundleId,
  testSeriesId: p.testSeriesId ?? null,
  liveSeriesId: p.liveSeriesId ?? null,
  studyMaterialId: p.studyMaterialId ?? null,
});

/** For the admin's "Send reminder" button: one unpaid checkout, now. */
export async function sendCheckoutReminder(paymentId: string) {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId }, include: { student: true } });
  const product = payment && (await productOf(payment));
  if (!payment?.studentId || !payment.student || !product) throw new ApiError(404, 'Checkout not found');
  if (payment.status !== 'pending' && payment.status !== 'failed') throw new ApiError(409, 'This checkout is no longer unpaid');
  if (!payment.student.marketingOptIn) throw new ApiError(400, "This student hasn't asked for updates. Contact them yourself instead.");
  if (!emailReady() && !whatsappReady('reminder')) throw new ApiError(503, 'Email and WhatsApp are not set up');
  if (await hasAll(payment.studentId, product)) throw new ApiError(409, 'The student has bought it since');
  const unpaid = unpaidOf({ ...payment, studentId: payment.studentId });
  await prisma.payment.updateMany({ where: sameProduct(unpaid), data: { reminderSentAt: new Date() } });
  await remind(unpaid);
}

let lastReminderCheck = 0;

// Runs after requests (like the Bin purge), at most every 10 minutes, so there's
// no cron job: opted-in students with a checkout left unpaid for an hour get one
// reminder per course or bundle, unless they've enrolled meanwhile.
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
        OR: [{ courseId: { not: null } }, { bundleId: { not: null } }, { testSeriesId: { not: null } }, { liveSeriesId: { not: null } }, { studyMaterialId: { not: null } }],
      },
      orderBy: { createdAt: 'desc' },
      take: 25,
      select: { id: true, studentId: true, courseId: true, bundleId: true, bundleCourseIds: true, testSeriesId: true, liveSeriesId: true, studyMaterialId: true },
    });
    for (const payment of due) {
      if (!payment.studentId) continue;
      const unpaid = unpaidOf({ ...payment, studentId: payment.studentId });
      // Claims every unpaid row for this student and course (or bundle), so one reminder covers repeated tries.
      const claimed = await prisma.payment.updateMany({ where: { ...sameProduct(unpaid), reminderSentAt: null }, data: { reminderSentAt: new Date() } });
      if (!claimed.count) continue;
      const product = await productOf(payment);
      if (!product || (await hasAll(payment.studentId, product))) continue;
      await remind(unpaid);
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
    where: { role: 'student', marketingOptIn: true, enrollments: { none: { courseId, ...activeEnrollment() } } },
    select: { id: true, name: true, email: true, phone: true },
  });
  if (!students.length) throw new ApiError(400, 'No opted-in students without this course yet');

  const link = (channel: MessageChannel) => courseLink(course.slug, channel, 'announcement', { utm_campaign: course.slug, ...(couponCode && { coupon: couponCode }) });
  const offer = couponCode ? `Use code ${couponCode} at checkout for a discount.` : '';
  const base = { kind: 'announcement', courseId };

  announcing.add(courseId);
  void (async () => {
    if (useEmail) {
      const fields = await templateFor('announcement');
      const emails = students.map((s) =>
        renderEmail(s.email, {
          kind: 'announcement',
          fields,
          vars: { name: greetName(s.name), course: course.courseTitle, status: course.isComingSoon ? 'is coming soon' : 'is now open', offer },
          button: { href: link('email') },
          unsubscribe: marketingLinks(s.id),
        })
      );
      const results = await sendEmails(emails);
      await log(students.map((s, i) => ({ channel: 'email', to: s.email, userId: s.id, ...base, ...sentAs(emails[i]), ...outcome(results[i]) })));
    }
    if (useWhatsApp) {
      const rows: LogRow[] = [];
      for (const s of students) {
        rows.push(
          s.phone
            ? { channel: 'whatsapp', to: s.phone, userId: s.id, ...base, ...outcome(await sendWhatsApp('announcement', s.phone, [greetName(s.name), course.courseTitle, link('whatsapp')])) }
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

// ---- Live mock test reminders ----------------------------------------------------

const LIVE_REMIND_BEFORE = 60 * 60 * 1000;
const LIVE_CHECK_MS = 5 * 60 * 1000;
let lastLiveCheck = 0;

// Students who tapped "Remind me" get one email in the hour before a live test starts (they asked
// for it, so it isn't marketing). Runs after requests at most every 5 minutes, so there's no cron.
export function sendLiveRemindersSoon() {
  const now = Date.now();
  if (now - lastLiveCheck < LIVE_CHECK_MS || !emailReady()) return;
  lastLiveCheck = now;
  void (async () => {
    const lives = await prisma.liveTest.findMany({ where: { isPublished: true, startsAt: { gt: new Date(now), lte: new Date(now + LIVE_REMIND_BEFORE) } } });
    for (const live of lives) {
      const due = await prisma.liveRegistration.findMany({ where: { liveTestId: live.id, reminderSentAt: null }, include: { user: true }, take: 500 });
      if (!due.length) continue;
      // Claimed first, so two servers or overlapping runs can't both send.
      await prisma.liveRegistration.updateMany({ where: { id: { in: due.map((d) => d.id) }, reminderSentAt: null }, data: { reminderSentAt: new Date() } });
      const when = live.startsAt.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
      const href = pageLink(`/mock-tests/live/${live.id}`, 'email', 'live-reminder');
      const rows: LogRow[] = [];
      const fields = await templateFor('live_reminder');
      for (const { user } of due) {
        const email = renderEmail(user.email, {
          kind: 'live_reminder',
          fields,
          vars: { name: greetName(user.name), liveTest: live.title, time: when, entryMinutes: String(live.entryMinutes) },
          button: { href },
          details: [
            ['Starts', `Today, ${when}`],
            ['Entry closes', `${live.entryMinutes} minutes after the start`],
          ],
        });
        const result = await sendEmail(email);
        rows.push({ channel: 'email', kind: 'live_reminder', to: user.email, userId: user.id, ...sentAs(email), ...outcome(result) });
      }
      await log(rows);
    }
  })().catch((error) => console.error('live test reminders failed', error));
}

// ---- Enrollment emails to admins -------------------------------------------------------------
// Admins chosen under Staff & roles → Enrollment emails hear about each paid enrollment (course,
// bundle, test series, live series; by checkout or added by an admin): at once, or in a summary
// around 8 pm India time. Every payment is stamped once it's paid (adminNotifiedAt) whether or not
// anyone is told, so it's never announced twice and each summary lists payments by that time.
// Educators are never told (they don't see enrollment numbers).

const DIGEST_CHECK_MS = 10 * 60 * 1000;
const DIGEST_HOUR = 20;
const IST_OFFSET_MS = 5.5 * HOUR_MS;
let lastDigestCheck = 0;

type AlertRow = { userId: string; courseIds: Prisma.JsonValue; user: { email: string; name: string | null } };
type PaidPayment = Prisma.PaymentGetPayload<{ include: { student: true } }>;

/** Whether an admin's choice of courses covers these (no choice: every purchase, series included). */
const wants = (alert: { courseIds: Prisma.JsonValue }, courseIds: string[]) => {
  const chosen = idList(alert.courseIds);
  return !chosen.length || courseIds.some((id) => chosen.includes(id));
};

/** "instagram · june-launch" from where the buyer came from, or "". */
function cameFrom(source: Prisma.JsonValue | null) {
  if (!source || typeof source !== 'object' || Array.isArray(source)) return '';
  const s = source as Record<string, unknown>;
  return [s.source, s.campaign].filter((x): x is string => typeof x === 'string' && x !== '').join(' · ');
}

/** "+91 98470 12345" from a saved "+919847012345"; other countries' numbers as saved. */
const readablePhone = (phone: string | null) => (phone && /^\+91\d{10}$/.test(phone) ? `+91 ${phone.slice(3, 8)} ${phone.slice(8)}` : (phone ?? ''));

/** The number typed in Razorpay's payment form, unless the student already has it. */
function payerPhoneLine(payment: PaidPayment) {
  const payer = normalizePhone(payment.payerContact);
  if (!payer || !payment.student) return [];
  const known = [payment.student.phone, ...otherPhonesOf(payment.student.otherPhones).map((p) => p.number)];
  return known.includes(payer) ? [] : [`From payment: ${readablePhone(payer)}`];
}

/** What an enrollment email says about one payment. */
async function enrollmentOf(payment: PaidPayment) {
  const product = await productOf(payment);
  if (!product || !payment.student) return null;
  // A bundle: the courses it gave at the time, not as it is now.
  const courseIds = product.bundleId && idList(payment.bundleCourseIds).length ? idList(payment.bundleCourseIds) : product.courseIds;
  const kind = product.material ? 'Study material' : product.liveSeries ? 'Live test series' : product.series ? 'Test series' : product.bundleId ? 'Bundle' : 'Course';
  return {
    student: payment.student.name || payment.student.email,
    email: payment.student.email,
    // Given at checkout; without one, the number typed in Razorpay's form.
    phone: payment.student.phone ? readablePhone(payment.student.phone) : payerPhoneLine(payment).map((line) => line.replace('From payment: ', '') + ' (from payment)')[0] ?? '',
    // Added by admins, e.g. a parent's: "Mother: +91 98470 12345", and the one typed in Razorpay's form
    // when it isn't one of theirs.
    otherPhones: [
      ...otherPhonesOf(payment.student.otherPhones).map((p) => (p.label ? `${p.label}: ${readablePhone(p.number)}` : readablePhone(p.number))),
      // The number typed in Razorpay's form, when it's another one (without a main number it's shown as the Phone).
      ...(payment.student.phone ? payerPhoneLine(payment) : []),
    ],
    product,
    kind,
    courseIds,
    amount: `${formatCurrency(payment.amount)}${payment.couponCode ? ` (coupon ${payment.couponCode})` : ''}`,
    paid: payment.amount,
    source: cameFrom(payment.source),
  };
}

/**
 * A payment just became paid: stamp it, and email the admins who asked to hear at once. Call it after
 * the payment is saved, without awaiting; it never throws. Repeat calls (the checkout callback and
 * Razorpay's webhook) find it stamped and do nothing.
 */
export async function notifyEnrollment(paymentId: string, how: 'checkout' | 'admin') {
  try {
    const claimed = await prisma.payment.updateMany({ where: { id: paymentId, status: 'paid', adminNotifiedAt: null }, data: { adminNotifiedAt: new Date() } });
    if (!claimed.count || !emailReady()) return;
    const alerts: AlertRow[] = await prisma.enrollmentAlert.findMany({
      where: { mode: 'instant', user: { role: 'admin' } },
      select: { userId: true, courseIds: true, user: { select: { email: true, name: true } } },
    });
    if (!alerts.length) return;
    const payment = await prisma.payment.findUnique({ where: { id: paymentId }, include: { student: true } });
    const enrollment = payment && (await enrollmentOf(payment));
    if (!enrollment) return;
    const to = alerts.filter((a) => wants(a, enrollment.courseIds));
    if (!to.length) return;
    const fields = await templateFor('enrollment_alert');
    const details: [string, string][] = [
      ['Student', enrollment.student],
      ['Email', enrollment.email],
      ...(enrollment.phone ? [['Phone', enrollment.phone] as [string, string]] : []),
      ...(enrollment.otherPhones.length ? [['Other numbers', enrollment.otherPhones.join(', ')] as [string, string]] : []),
      [enrollment.kind, enrollment.product.title],
      ['Amount paid', enrollment.amount],
      ...(enrollment.source ? [['Came from', enrollment.source] as [string, string]] : []),
      ['How', how === 'checkout' ? 'Online checkout' : 'Added by an admin'],
    ];
    const emails = to.map((a) =>
      renderEmail(a.user.email, {
        kind: 'enrollment_alert',
        fields,
        vars: { name: greetName(a.user.name), student: enrollment.student, product: enrollment.product.title, amount: enrollment.amount },
        button: { href: `${siteUrl()}/admin/payments` },
        details,
      })
    );
    const results = await Promise.all(emails.map((email) => sendEmail(email)));
    await log(
      to.map((a, i) => ({
        channel: 'email' as const,
        kind: 'enrollment_alert',
        to: a.user.email,
        userId: a.userId,
        paymentId,
        courseId: enrollment.product.courseId,
        bundleId: enrollment.product.bundleId,
        ...sentAs(emails[i]),
        ...outcome(results[i]),
      }))
    );
  } catch (error) {
    console.error('enrollment email failed', error);
  }
}

/** 8 pm India time today, as a moment. */
function todaysDigestTime(now: number) {
  const india = new Date(now + IST_OFFSET_MS);
  return Date.UTC(india.getUTCFullYear(), india.getUTCMonth(), india.getUTCDate(), DIGEST_HOUR) - IST_OFFSET_MS;
}

const DIGEST_MAX_ROWS = 60;

/**
 * Sends the evening summaries that are due: after 8 pm India time, to each admin on "Daily summary"
 * who hasn't had today's, listing the enrollments since their last one (at most a day back). Runs after
 * requests at most every 10 minutes, like the checkout reminders, so there's no cron. No enrollments: no email.
 */
export function sendEnrollmentDigestsSoon() {
  const now = Date.now();
  if (now - lastDigestCheck < DIGEST_CHECK_MS || !emailReady()) return;
  lastDigestCheck = now;
  const dueAt = todaysDigestTime(now);
  if (now < dueAt) return;
  void (async () => {
    const due = await prisma.enrollmentAlert.findMany({
      where: { mode: 'daily', user: { role: 'admin' }, OR: [{ lastDigestAt: null }, { lastDigestAt: { lt: new Date(dueAt) } }] },
      include: { user: { select: { email: true, name: true } } },
    });
    for (const alert of due) {
      // Claimed first, so two requests at once can't both send it.
      const claimed = await prisma.enrollmentAlert.updateMany({ where: { userId: alert.userId, lastDigestAt: alert.lastDigestAt }, data: { lastDigestAt: new Date(now) } });
      if (!claimed.count) continue;
      const dayBack = new Date(dueAt - 24 * HOUR_MS);
      const since = alert.lastDigestAt && alert.lastDigestAt > dayBack ? alert.lastDigestAt : dayBack;
      const payments = await prisma.payment.findMany({
        where: { status: 'paid', adminNotifiedAt: { gt: since, lte: new Date(now) } },
        include: { student: true },
        orderBy: { adminNotifiedAt: 'asc' },
      });
      const enrollments = (await Promise.all(payments.map(enrollmentOf))).filter((e): e is NonNullable<typeof e> => e != null && wants(alert, e.courseIds));
      if (!enrollments.length) continue;
      const count = `${enrollments.length} new enrollment${enrollments.length === 1 ? '' : 's'}`;
      const details: [string, string][] = enrollments
        .slice(0, DIGEST_MAX_ROWS)
        .map((e) => {
          const phones = [e.phone, ...e.otherPhones].filter(Boolean).join(', ');
          return [phones ? `${e.student} · ${phones}` : e.student, `${e.product.title} · ${e.amount}`];
        });
      if (enrollments.length > DIGEST_MAX_ROWS) details.push(['…', `and ${enrollments.length - DIGEST_MAX_ROWS} more on the Enrollments page`]);
      const email = renderEmail(alert.user.email, {
        kind: 'enrollment_digest',
        fields: await templateFor('enrollment_digest'),
        vars: {
          name: greetName(alert.user.name),
          count,
          total: formatCurrency(enrollments.reduce((sum, e) => sum + e.paid, 0)),
          date: new Date(now).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }),
        },
        button: { href: `${siteUrl()}/admin/enrollments` },
        details,
      });
      const result = await sendEmail(email);
      await log([{ channel: 'email', kind: 'enrollment_digest', to: alert.user.email, userId: alert.userId, ...sentAs(email), ...outcome(result) }]);
    }
  })().catch((error) => console.error('enrollment summaries failed', error));
}
