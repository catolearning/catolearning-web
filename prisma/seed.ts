import 'dotenv/config';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { PrismaClient } from '../src/generated/prisma/client';
import { slugify } from '../src/shared/lib/slug';
import { seed } from './seed-data';

// Loads the demo data into an empty database: `npm run db:seed`.
// Ids from the seed are kept, so links between rows survive.

const prisma = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: process.env.DATABASE_URL! }) });
const date = (iso: string) => new Date(iso);

async function main() {
  if (await prisma.course.count()) {
    console.log('Database already has data — skipping seed.');
    return;
  }

  await prisma.educator.createMany({ data: seed.educators.map((e) => ({ id: e._id, name: e.name, image: e.imageUrl, bio: e.bio })) });
  await prisma.user.createMany({
    data: seed.students.map((s) => ({
      id: s._id,
      name: s.name,
      email: s.email,
      image: s.imageUrl,
      role: 'student' as const,
      createdAt: date(s.joinedAt),
    })),
  });

  for (const c of seed.courses) {
    await prisma.course.create({
      data: {
        id: c._id,
        courseTitle: c.courseTitle,
        slug: slugify(c.courseTitle),
        courseDescription: c.courseDescription,
        courseThumbnail: c.courseThumbnail,
        coursePrice: c.coursePrice,
        discount: c.discount,
        isPublished: c.isPublished,
        courseContent: c.courseContent as object[],
        createdAt: date(c.createdAt),
        educatorId: c.educatorId,
        ratings: { create: c.courseRatings },
      },
    });
  }

  await prisma.enrollment.createMany({
    data: seed.enrollments.map((e) => ({ id: e._id, studentId: e.studentId, courseId: e.courseId, enrolledAt: date(e.enrolledAt) })),
  });
  await prisma.payment.createMany({
    data: seed.payments.map((p) => ({
      id: p._id,
      studentId: p.studentId,
      courseId: p.courseId,
      amount: p.amount,
      currency: p.currency,
      status: p.status,
      method: p.method,
      createdAt: date(p.createdAt),
    })),
  });
  await prisma.progress.createMany({
    data: seed.progress.map((p) => ({ id: p._id, studentId: p.studentId, courseId: p.courseId, lessonCompleted: p.lessonCompleted })),
  });
  await prisma.video.createMany({
    data: seed.videos.map((v) => ({
      id: v._id,
      videoId: v.videoId,
      fileName: v.fileName,
      durationSeconds: v.durationSeconds,
      fileSizeBytes: v.fileSizeBytes,
      status: v.status,
      thumbnailFrame: v.thumbnailFrame,
      chapters: v.chapters as object[],
      captions: v.captions as object[],
      createdAt: date(v.createdAt),
    })),
  });
  await prisma.library.createMany({
    data: seed.libraries.map((l) => ({ id: l._id, name: l.name, videoIds: l.videoIds, createdAt: date(l.createdAt) })),
  });
  await prisma.testimonial.createMany({ data: seed.testimonials.map((t, position) => ({ ...t, position })) });
  for (const { questions, ...test } of seed.mockTests) {
    await prisma.mockTest.create({
      data: {
        ...test,
        isPublished: true,
        questions: { create: questions.map((q, position) => ({ ...q, sectionId: test.sections[0].id, position })) },
      },
    });
  }

  console.log('Seeded demo data.');
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
