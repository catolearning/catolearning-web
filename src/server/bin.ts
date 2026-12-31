import 'server-only';
import { ApiError } from '@/api/errors';
import type { BinReceipt } from '@/features/bin/types';
import { Prisma } from '@/generated/prisma/client';
import { bunnyConfigured, deleteBunnyCollection, deleteBunnyVideo } from './bunny';
import { deleteDocument } from './bunnyStorage';
import { idList, prisma } from './db';
import type { Caller } from './guard';

// The Bin: deleted content is kept for BIN_DAYS so an admin can restore it.
// Deleting saves a snapshot of the row and everything that goes with it, then
// removes the rows, so the rest of the app never sees deleted content. Files
// on Bunny (videos, lesson PDFs) are only deleted when the entry is purged:
// after BIN_DAYS, or by "Delete forever". The Bunny sync skips binned videos
// and collections (binnedBunnyIds) so they don't come back meanwhile.

export const BIN_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

export type BinKind = 'course' | 'mockTest' | 'mockSection' | 'mockQuestion' | 'video' | 'videoCollection' | 'file' | 'fileCollection' | 'educator' | 'testimonial' | 'coupon' | 'campaign' | 'bundle' | 'testSeries' | 'liveTest' | 'liveSeries' | 'studyMaterial' | 'expense' | 'college' | 'ticket';

type Tx = Prisma.TransactionClient;
type Row = Record<string, unknown>;

// Snapshots go through JSON, so DateTime fields come back as ISO strings
// (Prisma accepts those). JSON columns holding null need Prisma.DbNull.
const fromSnapshot = <T extends Row>(row: Row, nullableJson: string[] = []) => {
  const out: Row = { ...row };
  for (const key of nullableJson) if (out[key] === null) out[key] = Prisma.DbNull;
  return out as T;
};
const toSnapshot = (value: unknown) => JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;

async function putInBin(tx: Tx, caller: Caller | null, entry: { kind: BinKind; label: string; detail?: string; snapshot: unknown }): Promise<BinReceipt> {
  const item = await tx.binItem.create({
    data: {
      kind: entry.kind,
      label: entry.label,
      detail: entry.detail ?? '',
      snapshot: toSnapshot(entry.snapshot),
      deletedBy: caller?.id ?? null,
      purgeAt: new Date(Date.now() + BIN_DAYS * DAY_MS),
    },
  });
  return { binItemId: item.id, label: item.label, kind: entry.kind };
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

// ---- Moving things to the Bin (callers check the usual guards first) -------

export async function binCourse(id: string, caller: Caller | null) {
  const course = await prisma.course.findUniqueOrThrow({ where: { id } });
  const [ratings, progress, payments, mockTests, coEducators] = await Promise.all([
    prisma.courseRating.findMany({ where: { courseId: id } }),
    prisma.progress.findMany({ where: { courseId: id } }),
    prisma.payment.findMany({ where: { courseId: id }, select: { id: true } }),
    prisma.mockTest.findMany({ where: { courseId: id }, select: { id: true } }),
    prisma.courseCoEducator.findMany({ where: { courseId: id } }),
  ]);
  const lessons = (course.courseContent as unknown as { moduleContent: { submoduleContent: unknown[] }[] }[]).flatMap((m) => m.moduleContent.flatMap((s) => s.submoduleContent)).length;
  return prisma.$transaction(async (tx) => {
    // Ratings and progress cascade; payments and mock tests only lose their link (restored below).
    await tx.course.delete({ where: { id } });
    return putInBin(tx, caller, {
      kind: 'course',
      label: course.courseTitle,
      detail: plural(lessons, 'lesson'),
      snapshot: { course, ratings, progress, coEducators, paymentIds: payments.map((p) => p.id), mockTestIds: mockTests.map((t) => t.id) },
    });
  });
}

export async function binMockTest(id: string, caller: Caller | null) {
  const test = await prisma.mockTest.findUniqueOrThrow({ where: { id } });
  const lives = await prisma.liveTest.count({ where: { testId: id } });
  if (lives) throw new ApiError(409, `This test is held live (${plural(lives, 'live test')}). Delete those from Live Mock Tests first`);
  const [questions, attempts] = await Promise.all([prisma.mockQuestion.findMany({ where: { testId: id } }), prisma.testAttempt.findMany({ where: { testId: id } })]);
  return prisma.$transaction(async (tx) => {
    await tx.testAttempt.deleteMany({ where: { testId: id } });
    await tx.mockTest.delete({ where: { id } }); // questions cascade
    return putInBin(tx, caller, {
      kind: 'mockTest',
      label: test.title,
      detail: `${plural(questions.length, 'question')}${attempts.length ? `, ${plural(attempts.length, 'attempt')}` : ''}`,
      snapshot: { test, questions, attempts },
    });
  });
}

/** A test section with all its questions, as one Bin entry. */
export async function binMockSection(testId: string, sectionId: string, caller: Caller | null) {
  const test = await prisma.mockTest.findUniqueOrThrow({ where: { id: testId } });
  const sections = (test.sections as { id: string; title: string }[] | null) ?? [];
  const index = sections.findIndex((sec) => sec.id === sectionId);
  if (index < 0) throw new ApiError(404, 'Section not found');
  const questions = await prisma.mockQuestion.findMany({ where: { testId, sectionId } });
  return prisma.$transaction(async (tx) => {
    await tx.mockQuestion.deleteMany({ where: { testId, sectionId } });
    await tx.mockTest.update({ where: { id: testId }, data: { sections: sections.filter((sec) => sec.id !== sectionId) as unknown as Prisma.InputJsonValue } });
    return putInBin(tx, caller, {
      kind: 'mockSection',
      label: sections[index].title,
      detail: `${plural(questions.length, 'question')} from "${test.title}"`,
      snapshot: { testId, section: sections[index], index, questions },
    });
  });
}

export async function binMockQuestion(id: string, caller: Caller | null) {
  const question = await prisma.mockQuestion.findUniqueOrThrow({ where: { id }, include: { test: { select: { title: true } } } });
  const { test, ...row } = question;
  return prisma.$transaction(async (tx) => {
    await tx.mockQuestion.delete({ where: { id } });
    const text = row.text.trim() || 'Image question';
    return putInBin(tx, caller, { kind: 'mockQuestion', label: text.length > 80 ? `${text.slice(0, 77)}…` : text, detail: `from "${test.title}"`, snapshot: { question: row } });
  });
}

export async function binVideo(id: string, caller: Caller | null) {
  const video = await prisma.video.findUniqueOrThrow({ where: { id } });
  const libraries = await prisma.library.findMany({ select: { id: true, videoIds: true } });
  const memberships = libraries.flatMap((l) => {
    const index = idList(l.videoIds).indexOf(id);
    return index < 0 ? [] : [{ libraryId: l.id, index }];
  });
  return prisma.$transaction(async (tx) => {
    for (const l of libraries) {
      const ids = idList(l.videoIds);
      if (ids.includes(id)) await tx.library.update({ where: { id: l.id }, data: { videoIds: ids.filter((v) => v !== id) } });
    }
    await tx.video.delete({ where: { id } });
    return putInBin(tx, caller, { kind: 'video', label: video.fileName, snapshot: { video, memberships } });
  });
}

export async function binVideoCollection(id: string, caller: Caller | null) {
  const library = await prisma.library.findUniqueOrThrow({ where: { id } });
  const videos = await prisma.video.findMany({ where: { id: { in: idList(library.videoIds) } } });
  return prisma.$transaction(async (tx) => {
    await tx.video.deleteMany({ where: { id: { in: videos.map((v) => v.id) } } });
    await tx.library.delete({ where: { id } });
    return putInBin(tx, caller, { kind: 'videoCollection', label: library.name, detail: plural(videos.length, 'video'), snapshot: { library, videos } });
  });
}

export async function binFile(id: string, caller: Caller | null) {
  const file = await prisma.libraryFile.findUniqueOrThrow({ where: { id }, include: { collection: { select: { name: true } } } });
  const { collection, ...row } = file;
  return prisma.$transaction(async (tx) => {
    await tx.libraryFile.delete({ where: { id } });
    return putInBin(tx, caller, { kind: 'file', label: row.title, detail: `PDF in "${collection.name}"`, snapshot: { file: row } });
  });
}

/** A PDF collection with its files (still on Bunny Storage until purged). */
export async function binFileCollection(id: string, caller: Caller | null) {
  const collection = await prisma.fileCollection.findUniqueOrThrow({ where: { id } });
  const files = await prisma.libraryFile.findMany({ where: { collectionId: id } });
  return prisma.$transaction(async (tx) => {
    await tx.libraryFile.deleteMany({ where: { collectionId: id } });
    await tx.fileCollection.delete({ where: { id } });
    return putInBin(tx, caller, {
      kind: 'fileCollection',
      label: collection.name,
      detail: files.length ? `PDF collection, ${plural(files.length, 'file')}` : 'PDF collection',
      snapshot: { collection, files },
    });
  });
}

export async function binEducator(id: string, caller: Caller | null) {
  const educator = await prisma.educator.findUniqueOrThrow({ where: { id } });
  return prisma.$transaction(async (tx) => {
    await tx.educator.delete({ where: { id } });
    return putInBin(tx, caller, { kind: 'educator', label: educator.name, snapshot: { educator } });
  });
}

export async function binTestimonial(id: string, caller: Caller | null) {
  const testimonial = await prisma.testimonial.findUniqueOrThrow({ where: { id } });
  return prisma.$transaction(async (tx) => {
    await tx.testimonial.delete({ where: { id } });
    return putInBin(tx, caller, { kind: 'testimonial', label: testimonial.name, detail: 'Testimonial', snapshot: { testimonial } });
  });
}

// The coupon's paid payments keep their code; their link to it (and campaigns' links) is restored with it.
export async function binCoupon(id: string, caller: Caller | null) {
  const coupon = await prisma.coupon.findUniqueOrThrow({ where: { id } });
  const [payments, campaigns] = await Promise.all([
    prisma.payment.findMany({ where: { couponId: id }, select: { id: true } }),
    prisma.campaign.findMany({ where: { couponId: id }, select: { id: true } }),
  ]);
  return prisma.$transaction(async (tx) => {
    await tx.coupon.delete({ where: { id } });
    return putInBin(tx, caller, {
      kind: 'coupon',
      label: coupon.code,
      detail: coupon.label || 'Coupon',
      snapshot: { coupon, paymentIds: payments.map((p) => p.id), campaignIds: campaigns.map((c) => c.id) },
    });
  });
}

/** A college. Its students stay, no longer grouped under it; they're grouped again on restore. */
export async function binCollege(id: string, caller: Caller | null) {
  const college = await prisma.college.findUniqueOrThrow({ where: { id } });
  const students = await prisma.user.findMany({ where: { collegeId: id }, select: { id: true, collegeJoinedAt: true } });
  return prisma.$transaction(async (tx) => {
    await tx.college.delete({ where: { id } });
    return putInBin(tx, caller, { kind: 'college', label: college.name, detail: plural(students.length, 'student'), snapshot: { college, students } });
  });
}

/** A bundle. Its payments keep the courses they gave; their link to it is restored with it. */
export async function binBundle(id: string, caller: Caller | null) {
  const bundle = await prisma.bundle.findUniqueOrThrow({ where: { id } });
  const payments = await prisma.payment.findMany({ where: { bundleId: id }, select: { id: true } });
  return prisma.$transaction(async (tx) => {
    await tx.bundle.delete({ where: { id } });
    return putInBin(tx, caller, { kind: 'bundle', label: bundle.title, detail: 'Bundle', snapshot: { bundle, paymentIds: payments.map((p) => p.id) } });
  });
}

/** A live mock test with its "Remind me" registrations. Its attempts stay with their students and link back on restore. */
export async function binLiveTest(id: string, caller: Caller | null) {
  const live = await prisma.liveTest.findUniqueOrThrow({ where: { id } });
  const [registrations, attempts] = await Promise.all([
    prisma.liveRegistration.findMany({ where: { liveTestId: id } }),
    prisma.testAttempt.findMany({ where: { liveTestId: id }, select: { id: true } }),
  ]);
  return prisma.$transaction(async (tx) => {
    await tx.liveTest.delete({ where: { id } }); // registrations cascade; attempts keep their results
    return putInBin(tx, caller, {
      kind: 'liveTest',
      label: live.title,
      detail: `Live mock test${attempts.length ? `, ${plural(attempts.length, 'attempt')}` : ''}`,
      snapshot: { live, registrations, attemptIds: attempts.map((a) => a.id) },
    });
  });
}

/** A test series. Its buyers lose the tests it gave until it's restored (their payments link back then). */
export async function binTestSeries(id: string, caller: Caller | null) {
  const series = await prisma.testSeries.findUniqueOrThrow({ where: { id } });
  const payments = await prisma.payment.findMany({ where: { testSeriesId: id }, select: { id: true } });
  return prisma.$transaction(async (tx) => {
    await tx.testSeries.delete({ where: { id } });
    return putInBin(tx, caller, { kind: 'testSeries', label: series.title, detail: 'Test series', snapshot: { series, paymentIds: payments.map((p) => p.id) } });
  });
}

/** A study material; its payments keep their record and link back on restore. Its PDFs stay in the File Library. */
export async function binStudyMaterial(id: string, caller: Caller | null) {
  const material = await prisma.studyMaterial.findUniqueOrThrow({ where: { id } });
  const payments = await prisma.payment.findMany({ where: { studyMaterialId: id }, select: { id: true } });
  return prisma.$transaction(async (tx) => {
    await tx.studyMaterial.delete({ where: { id } });
    return putInBin(tx, caller, { kind: 'studyMaterial', label: material.title, detail: 'Study material', snapshot: { material, paymentIds: payments.map((p) => p.id) } });
  });
}

/**
 * A live test series. Its live tests stay (as one-offs, so a scheduled exam still runs) and link back
 * on restore, as do its payments; meanwhile its buyers lose what it gave.
 */
export async function binLiveSeries(id: string, caller: Caller | null) {
  const series = await prisma.liveSeries.findUniqueOrThrow({ where: { id } });
  const [payments, lives] = await Promise.all([
    prisma.payment.findMany({ where: { liveSeriesId: id }, select: { id: true } }),
    prisma.liveTest.findMany({ where: { liveSeriesId: id }, select: { id: true } }),
  ]);
  return prisma.$transaction(async (tx) => {
    await tx.liveSeries.delete({ where: { id } });
    return putInBin(tx, caller, {
      kind: 'liveSeries',
      label: series.title,
      detail: `Live test series${lives.length ? `, ${plural(lives.length, 'live test')}` : ''}`,
      snapshot: { series, paymentIds: payments.map((p) => p.id), liveTestIds: lives.map((l) => l.id) },
    });
  });
}

/** An expense the admin recorded. */
export async function binExpense(id: string, caller: Caller | null) {
  const expense = await prisma.expense.findUniqueOrThrow({ where: { id } });
  return prisma.$transaction(async (tx) => {
    await tx.expense.delete({ where: { id } });
    const label = `${expense.vendor || expense.category} · ₹${expense.amount.toLocaleString('en-IN')}`;
    return putInBin(tx, caller, { kind: 'expense', label, detail: 'Expense', snapshot: { expense } });
  });
}

/** A ticket from the Tickets board. */
export async function binTicket(id: string, caller: Caller | null) {
  const ticket = await prisma.ticket.findUniqueOrThrow({ where: { id } });
  const [comments, events] = await Promise.all([prisma.ticketComment.findMany({ where: { ticketId: id } }), prisma.ticketEvent.findMany({ where: { ticketId: id } })]);
  return prisma.$transaction(async (tx) => {
    await tx.ticket.delete({ where: { id } });
    return putInBin(tx, caller, {
      kind: 'ticket',
      label: `#${ticket.number} ${ticket.title}`,
      detail: `${ticket.type === 'bug' ? 'Bug report' : 'Feature request'}${comments.length ? `, ${plural(comments.length, 'comment')}` : ''}`,
      snapshot: { ticket, comments, events },
    });
  });
}

/** A campaign with its spend entries and visit counts. */
export async function binCampaign(id: string, caller: Caller | null) {
  const campaign = await prisma.campaign.findUniqueOrThrow({ where: { id } });
  const [spends, visits] = await Promise.all([prisma.campaignSpend.findMany({ where: { campaignId: id } }), prisma.campaignVisit.findMany({ where: { campaignId: id } })]);
  return prisma.$transaction(async (tx) => {
    await tx.campaign.delete({ where: { id } });
    return putInBin(tx, caller, { kind: 'campaign', label: campaign.name, detail: 'Campaign', snapshot: { campaign, spends, visits } });
  });
}

// ---- Restoring ------------------------------------------------------------

const existingUserIds = async (tx: Tx, ids: string[]) =>
  new Set((await tx.user.findMany({ where: { id: { in: [...new Set(ids)] } }, select: { id: true } })).map((u) => u.id));

type Snapshot = Record<string, unknown>;

const restorers: Record<BinKind, (s: Snapshot, tx: Tx) => Promise<void>> = {
  async course(s, tx) {
    const course = s.course as Row & { slug: string; educatorId: string };
    if (await tx.course.findUnique({ where: { slug: course.slug }, select: { id: true } }))
      throw new ApiError(409, `Another course now uses the URL /course/${course.slug}. Change that course's URL first`);
    if (!(await tx.educator.findUnique({ where: { id: course.educatorId }, select: { id: true } })))
      throw new ApiError(409, "This course's educator was deleted. Restore the educator from the Bin first");
    // A restored course goes last in the list (its old place may have been filled since).
    const coursePlace = ((await tx.course.aggregate({ _max: { position: true } }))._max.position ?? -1) + 1;
    await tx.course.create({ data: { ...(fromSnapshot(course, ['pendingEdit']) as Prisma.CourseUncheckedCreateInput), position: coursePlace } });
    const ratings = s.ratings as Row[];
    if (ratings.length) await tx.courseRating.createMany({ data: ratings as unknown as Prisma.CourseRatingCreateManyInput[] });
    const progress = s.progress as (Row & { studentId: string })[];
    const students = await existingUserIds(tx, progress.map((p) => p.studentId));
    const kept = progress.filter((p) => students.has(p.studentId));
    if (kept.length) await tx.progress.createMany({ data: kept as unknown as Prisma.ProgressCreateManyInput[] });
    await tx.payment.updateMany({ where: { id: { in: s.paymentIds as string[] }, courseId: null }, data: { courseId: course.id as string } });
    const mockTestIds = (s.mockTestIds as string[] | undefined) ?? [];
    if (mockTestIds.length) await tx.mockTest.updateMany({ where: { id: { in: mockTestIds }, courseId: null }, data: { courseId: course.id as string } });
    // Its co-educators come back too, except any deleted since. Older Bin entries have none.
    const coEducators = (s.coEducators as { educatorId: string; position: number }[] | undefined) ?? [];
    const stillHere = new Set((await tx.educator.findMany({ where: { id: { in: coEducators.map((c) => c.educatorId) } }, select: { id: true } })).map((e) => e.id));
    const back = coEducators.filter((c) => stillHere.has(c.educatorId));
    if (back.length) await tx.courseCoEducator.createMany({ data: back.map((c) => ({ courseId: course.id as string, educatorId: c.educatorId, position: c.position })) });
  },
  async mockTest(s, tx) {
    const test = s.test as Row & { slug: string; courseId?: string | null };
    if (await tx.mockTest.findUnique({ where: { slug: test.slug }, select: { id: true } }))
      throw new ApiError(409, `Another mock test now uses the URL /mock-tests/${test.slug}`);
    // The course it offered may have gone since; the test comes back without the link.
    if (test.courseId && !(await tx.course.findUnique({ where: { id: test.courseId }, select: { id: true } }))) test.courseId = null;
    await tx.mockTest.create({ data: fromSnapshot(test) as Prisma.MockTestUncheckedCreateInput });
    const questions = s.questions as Row[];
    if (questions.length) await tx.mockQuestion.createMany({ data: questions as unknown as Prisma.MockQuestionCreateManyInput[] });
    const attempts = s.attempts as (Row & { userId: string })[];
    const users = await existingUserIds(tx, attempts.map((a) => a.userId));
    const kept = attempts.filter((a) => users.has(a.userId)).map((a) => fromSnapshot(a, ['sectionScores']));
    if (kept.length) await tx.testAttempt.createMany({ data: kept as unknown as Prisma.TestAttemptCreateManyInput[] });
  },
  async mockSection(s, tx) {
    const testId = s.testId as string;
    const section = s.section as { id: string };
    const test = await tx.mockTest.findUnique({ where: { id: testId }, select: { sections: true } });
    if (!test) throw new ApiError(409, 'Its mock test was deleted. Restore the test from the Bin first');
    const sections = (test.sections as { id: string }[] | null) ?? [];
    if (sections.some((sec) => sec.id === section.id)) throw new ApiError(409, 'This section is already back in the test');
    // Back where it was, as far as the test's current sections allow.
    sections.splice(Math.min(s.index as number, sections.length), 0, section);
    await tx.mockTest.update({ where: { id: testId }, data: { sections: sections as unknown as Prisma.InputJsonValue } });
    const questions = s.questions as Row[];
    if (questions.length) await tx.mockQuestion.createMany({ data: questions as unknown as Prisma.MockQuestionCreateManyInput[] });
  },
  async mockQuestion(s, tx) {
    const question = s.question as Row & { testId: string; sectionId: string };
    const test = await tx.mockTest.findUnique({ where: { id: question.testId }, select: { sections: true } });
    if (!test) throw new ApiError(409, 'Its mock test was deleted. Restore the test from the Bin first');
    const sections = (test.sections as { id: string }[] | null) ?? [];
    if (!sections.some((sec) => sec.id === question.sectionId)) throw new ApiError(409, 'Its section was removed from the test. Add the section back first');
    await tx.mockQuestion.create({ data: question as unknown as Prisma.MockQuestionUncheckedCreateInput });
  },
  async video(s, tx) {
    const video = s.video as Row & { id: string; videoId: string };
    if (await tx.video.findUnique({ where: { videoId: video.videoId }, select: { id: true } })) throw new ApiError(409, 'This video is already back in the Video Library');
    await tx.video.create({ data: video as unknown as Prisma.VideoCreateInput });
    for (const { libraryId, index } of s.memberships as { libraryId: string; index: number }[]) {
      const library = await tx.library.findUnique({ where: { id: libraryId }, select: { videoIds: true } });
      if (!library) continue;
      const ids = idList(library.videoIds).filter((v) => v !== video.id);
      ids.splice(Math.min(index, ids.length), 0, video.id);
      await tx.library.update({ where: { id: libraryId }, data: { videoIds: ids } });
    }
  },
  async videoCollection(s, tx) {
    const library = s.library as Row & { collectionId: string | null; videoIds: unknown };
    const videos = s.videos as (Row & { id: string; videoId: string })[];
    const taken = new Set((await tx.video.findMany({ where: { videoId: { in: videos.map((v) => v.videoId) } }, select: { videoId: true } })).map((v) => v.videoId));
    const fresh = videos.filter((v) => !taken.has(v.videoId));
    if (fresh.length) await tx.video.createMany({ data: fresh as unknown as Prisma.VideoCreateManyInput[] });
    // A collection the sync has made again since (Uncategorized, when a new video arrived with none) takes the videos back instead.
    const existing = library.collectionId ? await tx.library.findFirst({ where: { collectionId: library.collectionId } }) : null;
    if (existing) {
      const ids = idList(existing.videoIds);
      await tx.library.update({ where: { id: existing.id }, data: { videoIds: [...ids, ...fresh.map((v) => v.id).filter((id) => !ids.includes(id))] } });
    } else {
      await tx.library.create({ data: library as unknown as Prisma.LibraryCreateInput });
    }
  },
  async file(s, tx) {
    const file = s.file as Row & { collectionId: string };
    if (!(await tx.fileCollection.findUnique({ where: { id: file.collectionId }, select: { id: true } })))
      throw new ApiError(409, 'Its collection was deleted. Restore the collection from the Bin first');
    await tx.libraryFile.create({ data: file as unknown as Prisma.LibraryFileUncheckedCreateInput });
  },
  async fileCollection(s, tx) {
    await tx.fileCollection.create({ data: s.collection as unknown as Prisma.FileCollectionCreateInput });
    // Entries binned before collections took their files along have none.
    const files = (s.files as Row[] | undefined) ?? [];
    if (files.length) await tx.libraryFile.createMany({ data: files as unknown as Prisma.LibraryFileCreateManyInput[] });
  },
  async college(s, tx) {
    const college = s.college as Row & { id: string; code: string };
    if (await tx.college.findUnique({ where: { code: college.code }, select: { id: true } })) throw new ApiError(409, `Another college now uses the code ${college.code}`);
    await tx.college.create({ data: fromSnapshot(college) as unknown as Prisma.CollegeCreateInput });
    // Students who joined another college meanwhile stay there.
    for (const student of s.students as { id: string; collegeJoinedAt: string | null }[]) {
      await tx.user.updateMany({ where: { id: student.id, collegeId: null }, data: { collegeId: college.id, collegeJoinedAt: student.collegeJoinedAt } });
    }
  },
  async educator(s, tx) {
    await tx.educator.create({ data: s.educator as unknown as Prisma.EducatorCreateInput });
  },
  async ticket(s, tx) {
    const ticket = fromSnapshot(s.ticket as Row) as unknown as Prisma.TicketUncheckedCreateInput;
    // Entries binned before comments existed have none.
    const comments = ((s.comments as Row[] | undefined) ?? []).map((c) => fromSnapshot(c) as unknown as Prisma.TicketCommentUncheckedCreateInput);
    const events = ((s.events as Row[] | undefined) ?? []).map((e) => fromSnapshot(e) as unknown as Prisma.TicketEventUncheckedCreateInput);
    // The admins it named may have gone meanwhile.
    const people = await existingUserIds(
      tx,
      [ticket.reporterId, ticket.assigneeId, ...comments.map((c) => c.authorId), ...events.map((e) => e.actorId)].filter((id): id is string => Boolean(id))
    );
    const known = (id: string | null | undefined) => (id && people.has(id) ? id : null);
    // Its number went to a newer ticket while it was binned: it takes the next one.
    if (await tx.ticket.findUnique({ where: { number: ticket.number }, select: { id: true } })) {
      ticket.number = ((await tx.ticket.aggregate({ _max: { number: true } }))._max.number ?? 0) + 1;
    }
    await tx.ticket.create({
      data: { ...ticket, reporterId: known(ticket.reporterId), assigneeId: known(ticket.assigneeId) },
    });
    if (comments.length) await tx.ticketComment.createMany({ data: comments.map((c) => ({ ...c, authorId: known(c.authorId) })) });
    if (events.length) await tx.ticketEvent.createMany({ data: events.map((e) => ({ ...e, actorId: known(e.actorId) })) });
  },
  async expense(s, tx) {
    await tx.expense.create({ data: fromSnapshot(s.expense as Row) as unknown as Prisma.ExpenseUncheckedCreateInput });
  },
  async testimonial(s, tx) {
    await tx.testimonial.create({ data: s.testimonial as unknown as Prisma.TestimonialCreateInput });
  },
  async coupon(s, tx) {
    const coupon = s.coupon as Row & { id: string; code: string; referrerId?: string | null; ownerId?: string | null };
    const studentId = coupon.referrerId ?? coupon.ownerId;
    if (studentId && !(await tx.user.findUnique({ where: { id: studentId }, select: { id: true } })))
      throw new ApiError(409, 'The student this coupon belonged to was deleted');
    if (await tx.coupon.findUnique({ where: { code: coupon.code }, select: { id: true } })) throw new ApiError(409, `Another coupon now uses the code ${coupon.code}`);
    await tx.coupon.create({ data: coupon as unknown as Prisma.CouponUncheckedCreateInput });
    await tx.payment.updateMany({ where: { id: { in: s.paymentIds as string[] }, couponId: null }, data: { couponId: coupon.id } });
    await tx.campaign.updateMany({ where: { id: { in: (s.campaignIds as string[] | undefined) ?? [] }, couponId: null }, data: { couponId: coupon.id } });
  },
  async bundle(s, tx) {
    const bundle = s.bundle as Row & { id: string; slug: string };
    if (await tx.bundle.findUnique({ where: { slug: bundle.slug }, select: { id: true } })) throw new ApiError(409, `Another bundle now uses the URL ${bundle.slug}`);
    await tx.bundle.create({ data: bundle as unknown as Prisma.BundleCreateInput });
    await tx.payment.updateMany({ where: { id: { in: s.paymentIds as string[] }, bundleId: null }, data: { bundleId: bundle.id } });
  },
  async liveTest(s, tx) {
    const live = s.live as Row & { id: string; testId: string; liveSeriesId?: string | null; seriesId?: unknown };
    if (!(await tx.mockTest.findUnique({ where: { id: live.testId }, select: { id: true } }))) throw new ApiError(409, 'Its mock test was deleted. Restore the test from the Bin first');
    delete live.seriesId; // from before live series were their own product
    // The live series it was part of may have gone since; it comes back as a one-off then.
    if (live.liveSeriesId && !(await tx.liveSeries.findUnique({ where: { id: live.liveSeriesId }, select: { id: true } }))) live.liveSeriesId = null;
    await tx.liveTest.create({ data: fromSnapshot(live) as unknown as Prisma.LiveTestUncheckedCreateInput });
    const users = await existingUserIds(tx, (s.registrations as { userId: string }[]).map((r) => r.userId));
    const registrations = (s.registrations as (Row & { userId: string })[]).filter((r) => users.has(r.userId));
    if (registrations.length) await tx.liveRegistration.createMany({ data: registrations as unknown as Prisma.LiveRegistrationCreateManyInput[] });
    await tx.testAttempt.updateMany({ where: { id: { in: s.attemptIds as string[] }, liveTestId: null }, data: { liveTestId: live.id } });
  },
  async testSeries(s, tx) {
    const series = s.series as Row & { id: string; slug: string };
    if (await tx.testSeries.findUnique({ where: { slug: series.slug }, select: { id: true } })) throw new ApiError(409, `Another test series now uses the URL ${series.slug}`);
    const place = ((await tx.testSeries.aggregate({ _max: { position: true } }))._max.position ?? -1) + 1;
    await tx.testSeries.create({ data: { ...(fromSnapshot(series) as unknown as Prisma.TestSeriesUncheckedCreateInput), position: place } });
    await tx.payment.updateMany({ where: { id: { in: s.paymentIds as string[] }, testSeriesId: null }, data: { testSeriesId: series.id } });
  },
  async studyMaterial(s, tx) {
    const material = s.material as Row & { id: string; slug: string };
    if (await tx.studyMaterial.findUnique({ where: { slug: material.slug }, select: { id: true } })) throw new ApiError(409, `Another study material now uses the URL ${material.slug}`);
    const place = ((await tx.studyMaterial.aggregate({ _max: { position: true } }))._max.position ?? -1) + 1;
    await tx.studyMaterial.create({ data: { ...(fromSnapshot(material) as unknown as Prisma.StudyMaterialUncheckedCreateInput), position: place } });
    await tx.payment.updateMany({ where: { id: { in: s.paymentIds as string[] }, studyMaterialId: null }, data: { studyMaterialId: material.id } });
  },
  async liveSeries(s, tx) {
    const series = s.series as Row & { id: string; slug: string };
    if (await tx.liveSeries.findUnique({ where: { slug: series.slug }, select: { id: true } })) throw new ApiError(409, `Another live test series now uses the URL ${series.slug}`);
    const place = ((await tx.liveSeries.aggregate({ _max: { position: true } }))._max.position ?? -1) + 1;
    await tx.liveSeries.create({ data: { ...(fromSnapshot(series) as unknown as Prisma.LiveSeriesUncheckedCreateInput), position: place } });
    await tx.payment.updateMany({ where: { id: { in: s.paymentIds as string[] }, liveSeriesId: null }, data: { liveSeriesId: series.id } });
    await tx.liveTest.updateMany({ where: { id: { in: s.liveTestIds as string[] }, liveSeriesId: null }, data: { liveSeriesId: series.id } });
  },
  async campaign(s, tx) {
    const campaign = s.campaign as Row & { id: string; slug: string; couponId: string | null };
    if (await tx.campaign.findUnique({ where: { slug: campaign.slug }, select: { id: true } })) throw new ApiError(409, `Another campaign now uses the link name ${campaign.slug}`);
    // A coupon deleted meanwhile just leaves the campaign without one.
    const couponId = campaign.couponId && (await tx.coupon.findUnique({ where: { id: campaign.couponId }, select: { id: true } })) ? campaign.couponId : null;
    await tx.campaign.create({ data: { ...(campaign as unknown as Prisma.CampaignUncheckedCreateInput), couponId } });
    await tx.campaignSpend.createMany({ data: s.spends as unknown as Prisma.CampaignSpendCreateManyInput[] });
    await tx.campaignVisit.createMany({ data: s.visits as unknown as Prisma.CampaignVisitCreateManyInput[] });
  },
};

/** Puts a binned item back exactly as it was; 409 with the reason when it can't (a clash, or what it belonged to is gone). */
export async function restoreFromBin(id: string) {
  const item = await prisma.binItem.findUnique({ where: { id } });
  if (!item) throw new ApiError(404, 'This item is no longer in the Bin');
  await prisma.$transaction(async (tx) => {
    await restorers[item.kind as BinKind](item.snapshot as Snapshot, tx);
    await tx.binItem.delete({ where: { id } });
  });
  return { kind: item.kind as BinKind, label: item.label };
}

// ---- Purging --------------------------------------------------------------

// Files on Bunny go when their entry is purged. A failed Bunny delete is
// logged and the entry still goes (an orphaned file costs storage, not data).
async function deleteFilesOf(kind: BinKind, s: Snapshot) {
  const jobs: Promise<unknown>[] = [];
  if (kind === 'video' && bunnyConfigured()) jobs.push(deleteBunnyVideo((s.video as { videoId: string }).videoId));
  if (kind === 'videoCollection' && bunnyConfigured()) {
    for (const v of s.videos as { videoId: string }[]) jobs.push(deleteBunnyVideo(v.videoId));
    const collectionId = (s.library as { collectionId: string | null }).collectionId;
    if (collectionId && collectionId !== 'uncategorized') jobs.push(deleteBunnyCollection(collectionId));
  }
  if (kind === 'file') jobs.push(deleteDocument((s.file as { id: string }).id));
  if (kind === 'fileCollection') for (const f of (s.files as { id: string }[] | undefined) ?? []) jobs.push(deleteDocument(f.id));
  for (const result of await Promise.allSettled(jobs)) if (result.status === 'rejected') console.error('Bin purge: Bunny delete failed', result.reason);
}

/** Deletes a binned item for good, with its files on Bunny. */
export async function purgeFromBin(id: string) {
  const item = await prisma.binItem.findUnique({ where: { id } });
  if (!item) return;
  await prisma.binItem.delete({ where: { id } });
  await deleteFilesOf(item.kind as BinKind, item.snapshot as Snapshot);
}

export async function purgeExpired() {
  const expired = await prisma.binItem.findMany({ where: { purgeAt: { lt: new Date() } }, select: { id: true } });
  for (const { id } of expired) await purgeFromBin(id);
}

// Called after every API request (like log pruning), at most hourly.
let lastPurge = 0;
export function purgeBinSoon() {
  if (Date.now() - lastPurge < 60 * 60 * 1000) return;
  lastPurge = Date.now();
  purgeExpired().catch((error) => console.error('Bin purge failed', error));
}

/** Bunny videos and collections waiting in the Bin, which the library sync must not bring back. */
export async function binnedBunnyIds() {
  const items = await prisma.binItem.findMany({ where: { kind: { in: ['video', 'videoCollection'] } }, select: { kind: true, snapshot: true } });
  const videoGuids = new Set<string>();
  const collectionIds = new Set<string>();
  for (const { kind, snapshot } of items) {
    const s = snapshot as Snapshot;
    if (kind === 'video') videoGuids.add((s.video as { videoId: string }).videoId);
    else {
      for (const v of s.videos as { videoId: string }[]) videoGuids.add(v.videoId);
      // Uncategorized isn't a Bunny collection: new videos with none still need it.
      const collectionId = (s.library as { collectionId: string | null }).collectionId;
      if (collectionId && collectionId !== 'uncategorized') collectionIds.add(collectionId);
    }
  }
  return { videoGuids, collectionIds };
}
