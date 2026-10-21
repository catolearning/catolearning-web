import 'server-only';
import { z } from 'zod';
import sanitizeHtml from 'sanitize-html';

// Request bodies. The server owns ids, timestamps, counts and prices; these
// schemas only accept what the client is allowed to set.

const videoMeta = z.object({
  fileName: z.string(),
  videoId: z.string(),
  durationSeconds: z.number(),
  status: z.enum(['uploading', 'processing', 'ready', 'failed']),
  thumbnailFrame: z.number().int(),
  signedPlayback: z.object({ enabled: z.boolean(), expiresInMinutes: z.number().int().positive() }),
  chapters: z.array(z.object({ time: z.string(), label: z.string() })),
  captions: z.array(z.object({ language: z.string(), label: z.string() })),
});

const lesson = z.object({
  lessonId: z.string(),
  lessonOrder: z.number().int(),
  lessonTitle: z.string(),
  lessonDuration: z.number().nonnegative(),
  lessonUrl: z.string().nullable(),
  isPreviewFree: z.boolean(),
  videoMeta: videoMeta.optional(),
});

const courseContent = z.array(
  z.object({
    moduleId: z.string(),
    moduleOrder: z.number().int(),
    moduleTitle: z.string(),
    moduleContent: z.array(
      z.object({
        submoduleId: z.string(),
        submoduleOrder: z.number().int(),
        submoduleTitle: z.string(),
        submoduleContent: z.array(lesson),
      })
    ),
  })
);

// Bunny lessons store no URL — it's built per request (serializers.ts).
const stripBunnyUrls = (content: z.infer<typeof courseContent>) =>
  content.map((mod) => ({
    ...mod,
    moduleContent: mod.moduleContent.map((sub) => ({
      ...sub,
      submoduleContent: sub.submoduleContent.map((l) => (l.videoMeta?.videoId ? { ...l, lessonUrl: null } : l)),
    })),
  }));

const sanitizeDescription = (html: string) =>
  sanitizeHtml(html, { allowedTags: [...sanitizeHtml.defaults.allowedTags, 'h1', 'h2', 'img'], allowedAttributes: { a: ['href', 'target', 'rel'], img: ['src', 'alt'] } });

export const courseInput = z.object({
  courseTitle: z.string().trim().min(1),
  courseDescription: z.string().transform(sanitizeDescription),
  courseThumbnail: z.string(),
  coursePrice: z.number().nonnegative(),
  discount: z.number().min(0).max(100),
  isPublished: z.boolean(),
  educatorId: z.string(),
  courseContent: courseContent.transform(stripBunnyUrls),
});

const personInput = {
  name: z.string().trim().min(1),
  email: z.email().transform((e) => e.toLowerCase()),
  imageUrl: z.string().default(''),
};

export const educatorInput = z.object({ name: personInput.name, imageUrl: personInput.imageUrl, bio: z.string().optional() });
export const studentInput = z.object(personInput);

export const enrollmentInput = z.object({ studentId: z.string(), courseId: z.string() });

export const paymentInput = z.object({
  studentId: z.string(),
  courseId: z.string(),
  amount: z.number().nonnegative(),
  status: z.enum(['paid', 'pending', 'refunded', 'failed']),
  method: z.enum(['card', 'upi', 'netbanking']),
});

export const libraryInput = z.object({ name: z.string().trim().min(1) });
export const libraryPatch = z.object({ name: z.string().trim().min(1), videoIds: z.array(z.string()) }).partial();

export const videoPatch = videoMeta.omit({ videoId: true, status: true, durationSeconds: true }).extend({ fileSizeBytes: z.number() }).partial();
