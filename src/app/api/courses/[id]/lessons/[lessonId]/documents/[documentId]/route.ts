import { ApiError } from '@/api/errors';
import type { Lesson, Module } from '@/features/courses/types';
import { readDocument } from '@/server/bunnyStorage';
import { prisma } from '@/server/db';
import { route } from '@/server/guard';
import { watchableCourseIds } from '@/server/serializers';
import { LESSON_DOCUMENT_HEADER } from '@/shared/lib/constants';

type Params = { id: string; lessonId: string; documentId: string };

const findLesson = (content: Module[], lessonId: string): Lesson | undefined =>
  content.flatMap((m) => m.moduleContent.flatMap((s) => s.submoduleContent)).find((l) => l.lessonId === lessonId);

// Streams a lesson's PDF from Bunny Storage to the reader, only for students
// enrolled in the course (and admins). Unlike the video, a free-preview
// lesson's notes stay locked: notes are for enrolled students only.
// Nothing is cached. Opening the URL directly (a new tab, a download link)
// is refused, so the browser's own PDF viewer, with its download button,
// never shows it.
export const GET = route<Params>(
  async (req, { params, caller }) => {
    const dest = req.headers.get('sec-fetch-dest');
    if (req.headers.get(LESSON_DOCUMENT_HEADER) !== 'view' || (dest && dest !== 'empty')) throw new ApiError(404, 'Not found');

    const course = await prisma.course.findUnique({ where: { id: params.id }, select: { id: true, courseContent: true } });
    const lesson = course && findLesson(course.courseContent as unknown as Module[], params.lessonId);
    if (!course || !lesson?.attachments?.some((a) => a.documentId === params.documentId)) throw new ApiError(404, 'Not found');

    // Enrolled students and admins only (watchableCourseIds); free previews don't open notes.
    if (!caller) throw new ApiError(401, 'Sign in and enroll in this course to read its notes');
    if (!(await watchableCourseIds(caller, [course])).has(course.id)) throw new ApiError(403, 'Only students enrolled in this course can read its notes');

    const file = await readDocument(params.documentId);
    return new Response(file.body, {
      headers: {
        'Content-Type': 'application/pdf',
        ...(file.headers.get('content-length') && { 'Content-Length': file.headers.get('content-length')! }),
        'Cache-Control': 'private, no-store',
        'X-Robots-Tag': 'noindex',
      },
    });
  },
  { public: true }
);
