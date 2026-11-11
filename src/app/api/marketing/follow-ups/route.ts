import { z } from 'zod';
import type { FollowUp, FollowUpList } from '@/features/marketing/types';
import { prisma } from '@/server/db';
import { route, searchParams } from '@/server/guard';
import { channelStatus } from '@/server/messaging';

const DAY_MS = 24 * 60 * 60 * 1000;

// Students who started paying for a course in the last ?days= (default 14) and
// haven't got it: one row per student and course, the latest try first.
export const GET = route(
  async (req): Promise<FollowUpList> => {
    const days = z.coerce.number().int().min(1).max(365).catch(14).parse(searchParams(req).get('days') ?? 14);
    const unpaid = await prisma.payment.findMany({
      where: { status: { in: ['pending', 'failed'] }, createdAt: { gte: new Date(Date.now() - days * DAY_MS) }, studentId: { not: null }, courseId: { not: null } },
      orderBy: { createdAt: 'desc' },
      include: {
        student: { select: { id: true, name: true, email: true, phone: true, marketingOptIn: true, enrollments: { select: { courseId: true } } } },
        course: { select: { id: true, courseTitle: true, slug: true } },
      },
    });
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
      if (!p.student || !p.course || p.student.enrollments.some((e) => e.courseId === p.courseId)) continue;
      const key = `${p.studentId}:${p.courseId}`;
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
        course: { _id: p.course.id, courseTitle: p.course.courseTitle, slug: p.course.slug },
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
