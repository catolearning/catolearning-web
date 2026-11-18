import 'server-only';
import { ApiError } from '@/api/errors';
import { discountedPrice } from '@/features/courses/lib/courseStats';
import type { PaymentMethod } from '@/features/enrollments/types';
import { seriesPrice } from '@/features/tests/lib/series';
import { syncAccessForPayment } from './access';
import { prisma } from './db';
import { notifyEnrollment } from './messaging';
import { ownedSeriesIds } from './mockTestAccess';
import { savePhones, type PhoneEntry } from './phones';
import { activeEnrollment } from './validity';
import { enrollmentInclude, seriesEnrollmentId, seriesEnrollmentInclude, toEnrollment, toEnrollments, toSeriesEnrollment } from './serializers';
import { since, type PageRequest } from './paging';
import type { Prisma } from '@/generated/prisma/client';

// Admins enroll students in courses and test series from one list. Each one is recorded as a
// paid payment of what the student paid (0 for a free place), so the Payments page, revenue and
// receipts stay right. A course also gets its enrollment row (syncAccessForPayment); a series has
// none, as access to its tests follows the paid payment (mockTestAccess.ts).

const SERIES_PREFIX = 'series_';
export const seriesPaymentId = (id: string) => (id.startsWith(SERIES_PREFIX) ? id.slice(SERIES_PREFIX.length) : null);

type Input = {
  studentId: string;
  courseId?: string;
  testSeriesId?: string;
  amount: number;
  method: PaymentMethod;
  expiresAt?: string | null;
  /** The student's numbers (normalised): added to theirs on a new enrollment, replacing them on an edit. */
  phone?: string | null;
  otherPhones?: PhoneEntry[];
};

/** Course enrollments and paid test series, oldest first. */
export async function listEnrollments() {
  const [courses, series] = await Promise.all([
    prisma.enrollment.findMany({ include: enrollmentInclude, orderBy: { enrolledAt: 'asc' } }),
    prisma.payment.findMany({ where: { testSeriesId: { not: null }, status: 'paid' }, include: seriesEnrollmentInclude, orderBy: { createdAt: 'asc' } }),
  ]);
  return [...(await toEnrollments(courses)), ...series.map(toSeriesEnrollment)].sort((a, b) => a.enrolledAt.localeCompare(b.enrolledAt));
}

/**
 * One page of the Enrollments list, newest first: course enrollments and test series places together,
 * searched (student name, email or phone; course or series title) and filtered by the server. Only the
 * matching rows' ids and dates are read to sort and count; the page's rows are then loaded in full.
 */
export async function listEnrollmentsPage({ words, get, skip, size }: PageRequest) {
  const product = get('course');
  const kind = get('kind');
  const payment = get('payment');
  const after = since(get('date'));
  const student = (w: string) => ({ OR: [{ name: { contains: w } }, { email: { contains: w } }, { phone: { contains: w } }] });
  const seriesProduct = product.startsWith('series:') ? product.slice(7) : '';
  const wantCourses = kind !== 'testSeries' && !seriesProduct;
  const wantSeries = kind !== 'course' && (!product || Boolean(seriesProduct)) && (!payment || payment === 'paid');

  const courseWhere: Prisma.EnrollmentWhereInput = {
    AND: [
      ...words.map((w) => ({ OR: [{ student: student(w) }, { course: { courseTitle: { contains: w } } }] })),
      product && !seriesProduct ? { courseId: product } : {},
      after ? { enrolledAt: { gte: after } } : {},
    ],
  };
  const seriesWhere: Prisma.PaymentWhereInput = {
    testSeriesId: seriesProduct || { not: null },
    status: 'paid',
    AND: [...words.map((w) => ({ OR: [{ student: student(w) }, { testSeries: { title: { contains: w } } }] })), after ? { createdAt: { gte: after } } : {}],
  };

  // A course enrollment's payment status comes from matching it to its payment (toEnrollments), so with
  // that filter on, the matching enrollments are worked out first.
  const courseKeys: { id: string; at: Date }[] = !wantCourses
    ? []
    : payment
      ? (await toEnrollments(await prisma.enrollment.findMany({ where: courseWhere, include: enrollmentInclude })))
          .filter((e) => (payment === 'none' ? !e.paymentStatus : e.paymentStatus === payment))
          .map((e) => ({ id: e._id, at: new Date(e.enrolledAt) }))
      : (await prisma.enrollment.findMany({ where: courseWhere, select: { id: true, enrolledAt: true } })).map((e) => ({ id: e.id, at: e.enrolledAt }));
  const seriesKeys = wantSeries ? (await prisma.payment.findMany({ where: seriesWhere, select: { id: true, createdAt: true } })).map((p) => ({ id: seriesEnrollmentId(p.id), at: p.createdAt })) : [];

  const keys = [...courseKeys, ...seriesKeys].sort((a, b) => b.at.getTime() - a.at.getTime());
  const pageKeys = keys.slice(skip, skip + size);
  const courseIds = pageKeys.flatMap((k) => (seriesPaymentId(k.id) ? [] : [k.id]));
  const paymentIds = pageKeys.flatMap((k) => seriesPaymentId(k.id) ?? []);
  const [courses, series, allCourses, allSeries] = await Promise.all([
    courseIds.length ? prisma.enrollment.findMany({ where: { id: { in: courseIds } }, include: enrollmentInclude }).then(toEnrollments) : [],
    paymentIds.length ? prisma.payment.findMany({ where: { id: { in: paymentIds } }, include: seriesEnrollmentInclude }) : [],
    prisma.enrollment.count(),
    prisma.payment.count({ where: { testSeriesId: { not: null }, status: 'paid' } }),
  ]);
  const byId = new Map([...courses.map((e) => [e._id, e] as const), ...series.map((p) => [seriesEnrollmentId(p.id), toSeriesEnrollment(p)] as const)]);
  return { rows: pageKeys.flatMap((k) => byId.get(k.id) ?? []), total: keys.length, all: allCourses + allSeries };
}

export async function createEnrollment(input: Input) {
  const { studentId, amount, method } = input;
  if (!(await prisma.user.findUnique({ where: { id: studentId }, select: { id: true } }))) throw new ApiError(400, 'That student no longer exists');

  if (input.testSeriesId) {
    const series = await prisma.testSeries.findUnique({ where: { id: input.testSeriesId } });
    if (!series) throw new ApiError(400, 'That test series no longer exists');
    if (input.expiresAt) throw new ApiError(400, 'A test series place has no end date');
    if ((await ownedSeriesIds(studentId, [series])).size) throw new ApiError(409, 'This student already has this test series');
    const payment = await prisma.payment.create({
      data: { studentId, testSeriesId: series.id, amount, method, status: 'paid', listPrice: seriesPrice(series) },
      include: seriesEnrollmentInclude,
    });
    await savePhones(prisma, studentId, input, 'add');
    // Admins who asked hear about it (after the numbers are saved, so the email shows them).
    void notifyEnrollment(payment.id, 'admin');
    return toSeriesEnrollment(payment);
  }

  const course = await prisma.course.findUnique({ where: { id: input.courseId } });
  if (!course) throw new ApiError(400, 'That course no longer exists');
  // An ended enrollment can be renewed this way; an active one can't be added twice.
  if (await prisma.enrollment.findFirst({ where: { studentId, courseId: course.id, ...activeEnrollment() } })) throw new ApiError(409, 'This student is already enrolled');
  const paymentId = await prisma.$transaction(async (tx) => {
    const payment = await tx.payment.create({ data: { studentId, courseId: course.id, amount, method, status: 'paid', listPrice: discountedPrice(course) } });
    await syncAccessForPayment(tx, payment);
    if (input.expiresAt !== undefined) {
      await tx.enrollment.update({ where: { studentId_courseId: { studentId, courseId: course.id } }, data: { expiresAt: input.expiresAt && new Date(input.expiresAt) } });
    }
    return payment.id;
  });
  await savePhones(prisma, studentId, input, 'add');
  // After the transaction (and the numbers), so the email never waits on it: admins who asked hear about it.
  void notifyEnrollment(paymentId, 'admin');
  return toEnrollment(await prisma.enrollment.findUniqueOrThrow({ where: { studentId_courseId: { studentId, courseId: course.id } }, include: enrollmentInclude }));
}

/** The latest paid payment for exactly this student and course (not one via a bundle). */
const directPayment = (studentId: string, courseId: string) =>
  prisma.payment.findFirst({ where: { studentId, courseId, status: 'paid' }, orderBy: { createdAt: 'desc' } });

export async function updateEnrollment(id: string, input: Partial<Input>) {
  const paymentId = seriesPaymentId(id);
  if (paymentId) {
    if (input.courseId) throw new ApiError(400, 'Remove this test series and enroll the student in the course instead');
    if (input.expiresAt) throw new ApiError(400, 'A test series place has no end date');
    const payment = await prisma.payment.update({
      where: { id: paymentId },
      data: { studentId: input.studentId, testSeriesId: input.testSeriesId, amount: input.amount, method: input.method },
      include: seriesEnrollmentInclude,
    });
    if (payment.studentId) await savePhones(prisma, payment.studentId, input, 'replace');
    return toSeriesEnrollment(payment);
  }

  if (input.testSeriesId) throw new ApiError(400, 'Remove this course enrollment and add the test series instead');
  const current = await prisma.enrollment.findUniqueOrThrow({ where: { id } });
  const studentId = input.studentId ?? current.studentId;
  const courseId = input.courseId ?? current.courseId;
  const linked = await directPayment(current.studentId, current.courseId);
  await prisma.$transaction(async (tx) => {
    // An admin can extend or end access by hand (undefined leaves it as it is).
    const expiresAt = input.expiresAt === undefined ? undefined : input.expiresAt && new Date(input.expiresAt);
    await tx.enrollment.update({ where: { id }, data: { studentId, courseId, expiresAt } });
    // The payment moves with the enrollment and takes the edited amount and method; one added by
    // hand before payments were recorded gets its payment now.
    if (linked) await tx.payment.update({ where: { id: linked.id }, data: { studentId, courseId, amount: input.amount, method: input.method } });
    else if (input.amount != null && input.method) {
      const course = await tx.course.findUniqueOrThrow({ where: { id: courseId } });
      await tx.payment.create({ data: { studentId, courseId, amount: input.amount, method: input.method, status: 'paid', listPrice: discountedPrice(course) } });
    }
  });
  await savePhones(prisma, studentId, input, 'replace');
  return toEnrollment(await prisma.enrollment.findUniqueOrThrow({ where: { id }, include: enrollmentInclude }));
}

// Taking a place away: its payment is marked refunded (a free one is just deleted), so the
// records match what the student has. A course enrollment goes with it.
export async function removeEnrollment(id: string) {
  const paymentId = seriesPaymentId(id);
  const enrollment = paymentId ? null : await prisma.enrollment.findUniqueOrThrow({ where: { id } });
  const payment = paymentId ? await prisma.payment.findUniqueOrThrow({ where: { id: paymentId } }) : await directPayment(enrollment!.studentId, enrollment!.courseId);
  await prisma.$transaction(async (tx) => {
    if (payment) {
      if (payment.amount > 0) await tx.payment.update({ where: { id: payment.id }, data: { status: 'refunded' } });
      else await tx.payment.delete({ where: { id: payment.id } });
    }
    if (enrollment) await tx.enrollment.deleteMany({ where: { id: enrollment.id } });
  });
}
