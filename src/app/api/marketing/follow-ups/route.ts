import { z } from 'zod';
import type { FollowUp, FollowUpList } from '@/features/marketing/types';
import { idList, prisma } from '@/server/db';
import { route, searchParams } from '@/server/guard';
import { channelStatus } from '@/server/messaging';
import { testsOwnedBy } from '@/server/mockTestAccess';
import { materialsOwnedBy } from '@/server/studyMaterials';
import { activeEnrollment } from '@/server/validity';

const DAY_MS = 24 * 60 * 60 * 1000;

// Students who started paying for a course, bundle, (live) test series or study material in the last ?days= (default 14) and
// haven't got it: one row per student and course, the latest try first.
export const GET = route(
  async (req): Promise<FollowUpList> => {
    const days = z.coerce.number().int().min(1).max(365).catch(14).parse(searchParams(req).get('days') ?? 14);
    const unpaid = await prisma.payment.findMany({
      where: {
        status: { in: ['pending', 'failed'] },
        createdAt: { gte: new Date(Date.now() - days * DAY_MS) },
        studentId: { not: null },
        OR: [{ courseId: { not: null } }, { bundleId: { not: null } }, { testSeriesId: { not: null } }, { liveSeriesId: { not: null } }, { studyMaterialId: { not: null } }],
      },
      orderBy: { createdAt: 'desc' },
      include: {
        student: { select: { id: true, name: true, email: true, phone: true, marketingOptIn: true, enrollments: { where: activeEnrollment(), select: { courseId: true } } } },
        course: { select: { id: true, courseTitle: true, slug: true } },
        bundle: { select: { id: true, title: true, slug: true, courseIds: true } },
        testSeries: { select: { id: true, title: true, slug: true } },
        liveSeries: { select: { id: true, title: true, slug: true } },
        studyMaterial: { select: { id: true, title: true, slug: true, courseIds: true } },
      },
    });
    // The series students who tried to buy one already have (bought since, or with a course).
    const testBuyers = [...new Set(unpaid.filter((p) => p.testSeries || p.liveSeries).map((p) => p.studentId!))];
    const testsOwned = new Map(await Promise.all(testBuyers.map(async (id) => [id, await testsOwnedBy(id)] as const)));
    const materialBuyers = [...new Set(unpaid.filter((p) => p.studyMaterial).map((p) => p.studentId!))];
    const materialsOwned = new Map(await Promise.all(materialBuyers.map(async (id) => [id, await materialsOwnedBy(id)] as const)));
    // A phone number from an earlier Razorpay payment helps when the student never gave one.
    const studentIds = [...new Set(unpaid.map((p) => p.studentId!))];
    const contacts = await prisma.payment.findMany({
      where: { studentId: { in: studentIds }, payerContact: { not: null } },
      orderBy: { createdAt: 'desc' },
      select: { studentId: true, payerContact: true },
    });
    const payerPhone = new Map<string, string>();
    for (const c of contacts) if (!payerPhone.has(c.studentId!)) payerPhone.set(c.studentId!, c.payerContact!);

    const rows = new Map<string, FollowUp>();
    for (const p of unpaid) {
      const product: FollowUp['product'] | null = p.course
        ? { kind: 'course', _id: p.course.id, title: p.course.courseTitle, path: `/course/${p.course.slug}` }
        : p.bundle
          ? { kind: 'bundle', _id: p.bundle.id, title: p.bundle.title, path: `/bundles/${p.bundle.slug}` }
          : p.testSeries
            ? { kind: 'testSeries', _id: p.testSeries.id, title: p.testSeries.title, path: `/mock-tests/series/${p.testSeries.slug}` }
            : p.liveSeries
              ? { kind: 'liveSeries', _id: p.liveSeries.id, title: p.liveSeries.title, path: `/mock-tests/live-series/${p.liveSeries.slug}` }
              : p.studyMaterial
                ? { kind: 'studyMaterial', _id: p.studyMaterial.id, title: p.studyMaterial.title, path: `/study-materials/${p.studyMaterial.slug}` }
                : null;
      if (!p.student || !product) continue;
      // Gone from the list once they have it: the course, every course in the bundle, or the series.
      const tests = testsOwned.get(p.student.id);
      if (p.testSeries && tests?.seriesIds.includes(p.testSeries.id)) continue;
      if (p.liveSeries && tests?.liveSeriesIds.includes(p.liveSeries.id)) continue;
      if (p.studyMaterial && materialsOwned.get(p.student.id)?.includes(p.studyMaterial.id)) continue;
      const owned = new Set(p.student.enrollments.map((e) => e.courseId));
      const needs = p.course ? [p.course.id] : p.bundle ? idList(p.bundle.courseIds) : [];
      if (needs.length && needs.every((id) => owned.has(id))) continue;
      const key = `${p.studentId}:${product._id}`;
      const row = rows.get(key);
      if (row) {
        row.attempts += 1;
        row.reminderSentAt ??= p.reminderSentAt?.toISOString() ?? null;
        continue;
      }
      rows.set(key, {
        _id: p.id,
        student: {
          _id: p.student.id,
          name: p.student.name ?? '',
          email: p.student.email,
          phone: p.student.phone ?? payerPhone.get(p.student.id) ?? null,
          marketingOptIn: p.student.marketingOptIn,
        },
        product,
        amount: p.amount,
        couponCode: p.couponCode,
        status: p.status as FollowUp['status'],
        attempts: 1,
        createdAt: p.createdAt.toISOString(),
        reminderSentAt: p.reminderSentAt?.toISOString() ?? null,
      });
    }
    return { channels: channelStatus(), followUps: [...rows.values()] };
  },
  { roles: ['admin'] }
);
