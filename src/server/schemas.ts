import 'server-only';
import { z } from 'zod';
import sanitizeHtml from 'sanitize-html';
import { slugify } from '@/shared/lib/slug';
import { cleanPermissions, isPageKey } from '@/shared/permissions';
import { normalizePhone } from './whatsapp';
import { TICKET_PRIORITIES, TICKET_STATUSES, TICKET_TYPES, type TicketPriority, type TicketStatus, type TicketType } from '@/shared/tickets';

// Request bodies. The server owns ids, timestamps, counts and prices; these
// schemas only accept what the client is allowed to set.

const videoMeta = z.object({
  fileName: z.string(),
  videoId: z.string(),
  durationSeconds: z.number(),
  status: z.enum(['uploading', 'processing', 'ready', 'failed']),
  thumbnailFrame: z.number().int(),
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
  // PDF notes are sold as study materials now; a lesson's old `attachments` are dropped (zod strips
  // unknown keys), so each course loses them on its next save.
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
      }),
    ),
  }),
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
  sanitizeHtml(html, {
    allowedTags: [...sanitizeHtml.defaults.allowedTags, 'h1', 'h2', 'img'],
    allowedAttributes: { a: ['href', 'target', 'rel'], img: ['src', 'alt'] },
  });

// A published course must be watchable: at least one lesson, and every
// lesson has a video (a Bunny video, or an older lesson's URL).
const publishable = (course: { isPublished: boolean; courseContent: z.infer<typeof courseContent> }, ctx: z.RefinementCtx) => {
  if (!course.isPublished) return;
  const lessons = course.courseContent.flatMap((m) => m.moduleContent.flatMap((s) => s.submoduleContent));
  const missing = lessons.filter((l) => !l.videoMeta?.videoId && !l.lessonUrl).length;
  if (!lessons.length) ctx.addIssue({ code: 'custom', path: ['courseContent'], message: 'Add at least one lesson before publishing' });
  else if (missing)
    ctx.addIssue({
      code: 'custom',
      path: ['courseContent'],
      message: `${missing} lesson(s) have no video yet. Pick a video for each lesson, or save as draft`,
    });
};

// Images next/image can render: site assets, admin uploads (/api/uploads)
// and Google profile photos. Pasted URLs from other hosts would crash the
// pages that show them, so they're refused here.
const imageSrc = z
  .string()
  .refine(
    (v) => v === '' || /^\/(assets|api\/uploads)\//.test(v) || v.startsWith('https://lh3.googleusercontent.com/'),
    'Upload the image instead of linking it',
  );

const courseFields = z.object({
  courseTitle: z.string().trim().min(1),
  // Empty means automatic (see courseSlug in src/server/courseSlug.ts).
  slug: z
    .string()
    .optional()
    .transform((s) => slugify(s ?? '') || undefined),
  courseDescription: z.string().transform(sanitizeDescription),
  courseThumbnail: imageSrc.refine(Boolean, 'Choose a thumbnail'),
  coursePrice: z.number().nonnegative(),
  discount: z.number().min(0).max(100),
  // Months of access from the purchase; null means no end date.
  validityMonths: z.number().int().min(1, 'Validity is at least 1 month').max(120, 'Validity is at most 120 months').nullable().default(null),
  isPublished: z.boolean(),
  isComingSoon: z.boolean().default(false),
  educatorId: z.string(),
  // Educators teaching it beside the main one, in order (the main one is left out if listed).
  coEducatorIds: z.array(z.string().min(1)).max(10).default([]),
  courseContent: courseContent.transform(stripBunnyUrls),
});

// What an educator may write in a course (src/server/courseReview.ts): no price, URL, educator or status.
export const educatorCourseInput = z.object({
  courseTitle: courseFields.shape.courseTitle.pipe(z.string().max(200)),
  courseDescription: courseFields.shape.courseDescription,
  courseThumbnail: courseFields.shape.courseThumbnail,
  courseContent: courseFields.shape.courseContent,
  // The course's updatedAt when they opened it: a save over a newer one (a co-educator's) is refused.
  baseVersion: z.iso.datetime().optional(),
});

// An admin acting on an educator's submission.
export const courseReviewInput = z.discriminatedUnion('action', [
  z.object({ action: z.literal('return'), note: z.string().trim().min(1, 'Say what to change').max(2000) }),
  z.object({ action: z.literal('apply') }),
]);

// Publishing a course ends its coming-soon period.
export const courseInput = courseFields
  .superRefine(publishable)
  .transform((c) => ({ ...c, isComingSoon: c.isComingSoon && !c.isPublished }));

const personInput = {
  name: z.string().trim().min(1),
  email: z.email().transform((e) => e.toLowerCase()),
  imageUrl: imageSrc.default(''),
};

export const educatorInput = z.object({
  name: personInput.name,
  imageUrl: personInput.imageUrl,
  bio: z.string().optional(),
  // The Google account that signs in to the educator panel as this profile; '' removes it, left out keeps it.
  signInEmail: z.union([z.literal(''), personInput.email]).optional(),
  abilities: z
    .object({ canCreateCollections: z.boolean(), canUpload: z.boolean(), canEditOwnUploads: z.boolean(), uploadsNeedApproval: z.boolean() })
    .partial()
    .optional(),
});
// What an educator may do in the Video and File Libraries (src/server/educatorMedia.ts).
const educatorAbilities = z
  .object({ canCreateCollections: z.boolean(), canUpload: z.boolean(), canEditOwnUploads: z.boolean(), uploadsNeedApproval: z.boolean() })
  .partial();

// An admin's edit of an educator: only the fields sent change (no defaults; see studentPatch).
export const educatorPatch = z.object({
  name: personInput.name.optional(),
  imageUrl: imageSrc.optional(),
  bio: z.string().optional(),
  signInEmail: z.union([z.literal(''), personInput.email]).optional(),
  abilities: educatorAbilities.optional(),
});

// Which educators a collection is shared with: Use, or Use and upload.
export const collectionGrantsInput = z.object({
  grants: z.array(z.object({ educatorId: z.string().min(1), canUpload: z.boolean() })).max(200),
});

// An admin's verdict on an educator's upload; a rejection says why.
export const approvalInput = z.discriminatedUnion('action', [
  z.object({ action: z.literal('approve') }),
  z.object({ action: z.literal('reject'), note: z.string().trim().min(1, 'Say why, so the educator can fix it').max(1000) }),
]);

// An educator editing their own profile from their panel (the sign-in email stays with admins).
export const educatorProfileInput = z.object({
  name: personInput.name.pipe(z.string().max(120)),
  imageUrl: personInput.imageUrl,
  bio: z.string().trim().max(1500, 'Keep the bio under 1500 characters'),
});
// A student's main phone number as typed; empty clears it. Saved normalised (+919847012345).
const phoneField = z
  .string()
  .trim()
  .max(30)
  .transform((value, ctx) => {
    if (!value) return null;
    const phone = normalizePhone(value);
    if (!phone) ctx.addIssue({ code: 'custom', message: `“${value}” isn’t a phone number` });
    return phone ?? z.NEVER;
  });
// Other numbers, one per line, each optionally "Who: number" (e.g. "Mother: 98470 12345").
const otherPhonesField = z
  .string()
  .max(3000)
  .transform((text, ctx) => {
    const entries: { number: string; label: string }[] = [];
    for (const [i, raw] of text.split('\n').entries()) {
      const line = raw.trim();
      if (!line) continue;
      const colon = line.indexOf(':');
      const label = colon > 0 ? line.slice(0, colon).trim().slice(0, 40) : '';
      const number = normalizePhone(colon > 0 ? line.slice(colon + 1) : line);
      if (!number) {
        ctx.addIssue({ code: 'custom', message: `Line ${i + 1}, “${line}”, isn’t a phone number` });
        continue;
      }
      if (!entries.some((e) => e.number === number)) entries.push({ number, label });
    }
    if (entries.length > 10) ctx.addIssue({ code: 'custom', message: 'Up to 10 other numbers' });
    return entries;
  });

export const studentInput = z.object(personInput);
// An admin's edit of a student: their details, and the college they're grouped under (null: none).
// No defaults here: zod fills a field's default even inside .partial(), so a partial edit would wipe
// the photo it didn't send.
export const studentPatch = z.object({
  name: personInput.name.optional(),
  email: personInput.email.optional(),
  imageUrl: imageSrc.optional(),
  collegeId: z.string().min(1).nullable().optional(),
  phone: phoneField.optional(),
  otherPhones: otherPhonesField.optional(),
});

// A college's join code: capital letters and digits, as typed (lowercase is raised).
const collegeCode = z
  .string()
  .trim()
  .transform((c) => c.toUpperCase())
  .pipe(z.string().regex(/^[A-Z0-9]{4,20}$/, 'The join code takes 4 to 20 letters and digits, no spaces'));
export const collegeInput = z.object({
  name: z.string().trim().min(1, 'Give the college a name').max(160),
  place: z.string().trim().max(120).default(''),
  // Empty: one is made from the name.
  code: z.union([z.literal(''), collegeCode]).default(''),
  isOpen: z.boolean().default(true),
});
// No defaults: zod would apply them to omitted fields in a partial update.
export const collegePatch = z.object({ name: collegeInput.shape.name, place: z.string().trim().max(120), code: collegeCode, isOpen: z.boolean() }).partial();
export const joinCollegeInput = z.object({ code: z.string().trim().min(1).max(40) });
export const adminInput = z.object({ email: personInput.email, staffRoleId: z.string().min(1).nullable().default(null) });
// A staff member's role; null makes them a full admin.
export const adminPatch = z.object({ staffRoleId: z.string().min(1).nullable() });

// A staff role: a name and, per admin page, "view" or "manage" (pages left out are closed).
export const staffRoleInput = z.object({
  name: z.string().trim().min(1, 'Give the role a name').max(60),
  description: z.string().trim().max(300).default(''),
  permissions: z.record(z.string(), z.enum(['view', 'manage'])).transform(cleanPermissions),
});

// Shown on the landing page. Without a position, a new one goes last.
const testimonialFields = {
  name: z.string().trim().min(1),
  role: z.string().trim(),
  image: imageSrc,
  rating: z.number().min(1).max(5),
  feedback: z.string().trim().min(1),
  position: z.number().int().min(0).optional(),
};
export const testimonialInput = z.object({
  ...testimonialFields,
  role: testimonialFields.role.default(''),
  image: testimonialFields.image.default(''),
});
// No defaults here: zod applies them even to omitted fields, which would blank out what a partial update didn't send.
export const testimonialPatch = z.object(testimonialFields).partial();

// The home hero's announcement. Links stay on this site (a path starting with "/"), never another host.
export const heroAnnouncementInput = z.object({
  text: z.string().trim().max(120),
  href: z
    .string()
    .trim()
    .max(200)
    .refine((v) => v === '' || (v.startsWith('/') && !v.startsWith('//')), 'Link to a page on this site, starting with /'),
  active: z.boolean(),
});

// The home page's free YouTube lessons, the main one first; none hides the section. A link is any of YouTube's
// own forms and comes out as the video's id. Shorts are refused: they're upright, and the player is 16:9.
const YOUTUBE_LINK = /^(?:https?:\/\/)?(?:(?:www\.|m\.)?youtube\.com\/(?:watch\?(?:[^#]*&)?v=|live\/|embed\/)|youtu\.be\/)([\w-]{11})(?![\w-])/;
export const homeVideosInput = z.object({
  videos: z
    .array(
      z.object({
        url: z
          .string()
          .trim()
          .max(300)
          .refine((v) => !/youtube\.com\/shorts\//.test(v), 'Shorts don’t fit this player. Choose full-length videos.')
          .refine((v) => v.includes('/shorts/') || YOUTUBE_LINK.test(v), 'Paste YouTube video links, like https://www.youtube.com/watch?v=…')
          .transform((v) => v.match(YOUTUBE_LINK)?.[1] ?? ''),
        title: z.string().trim().max(120).default(''),
      }),
    )
    .max(5, 'Choose up to 5 videos')
    .refine((list) => new Set(list.map((v) => v.url)).size === list.length, 'The same video is in the list twice'),
});

// Discount codes. Codes are letters, digits, - and _, stored uppercase.
const couponFields = {
  code: z
    .string()
    .trim()
    .min(3, 'Codes need at least 3 characters')
    .max(30)
    .regex(/^[A-Za-z0-9_-]+$/, 'Use only letters, numbers, - and _')
    .transform((c) => c.toUpperCase()),
  kind: z.enum(['percent', 'flat']),
  value: z.number().positive('The discount must be more than 0'),
  courseIds: z.array(z.string()).max(200),
  maxUses: z.number().int().positive().nullable(),
  perUserOnce: z.boolean(),
  startsAt: z.iso.datetime({ offset: true }).nullable(),
  expiresAt: z.iso.datetime({ offset: true }).nullable(),
  isActive: z.boolean(),
  label: z.string().trim().max(120),
};
const couponRules = <T extends { kind?: 'percent' | 'flat'; value?: number; startsAt?: string | null; expiresAt?: string | null }>(c: T, ctx: z.RefinementCtx) => {
  if (c.kind === 'percent' && c.value != null && c.value > 100) ctx.addIssue({ code: 'custom', path: ['value'], message: 'A percentage can be at most 100' });
  if (c.startsAt && c.expiresAt && new Date(c.expiresAt) <= new Date(c.startsAt))
    ctx.addIssue({ code: 'custom', path: ['expiresAt'], message: 'The coupon must end after it starts' });
};
export const couponInput = z
  .object({
    ...couponFields,
    courseIds: couponFields.courseIds.default([]),
    maxUses: couponFields.maxUses.default(null),
    perUserOnce: couponFields.perUserOnce.default(true),
    startsAt: couponFields.startsAt.default(null),
    expiresAt: couponFields.expiresAt.default(null),
    isActive: couponFields.isActive.default(true),
    label: couponFields.label.default(''),
  })
  .superRefine(couponRules);
// No defaults: zod would apply them to omitted fields and blank out what a partial update didn't send.
export const couponPatch = z.object(couponFields).partial().superRefine(couponRules);

// A student's contact preferences. The phone is stored as +<country><number>; empty clears it.
export const contactInput = z
  .object({
    phone: z
      .string()
      .max(24)
      .nullable()
      .transform((raw, ctx) => {
        if (!raw?.trim()) return null;
        const phone = normalizePhone(raw);
        if (!phone) ctx.addIssue({ code: 'custom', message: 'Enter a 10-digit mobile number, or one with its + country code' });
        return phone;
      }),
    marketingOptIn: z.boolean(),
    // The after-purchase "WhatsApp updates?" card was answered (yes or no thanks).
    whatsappAnswered: z.literal(true),
  })
  .partial();

export const announcementInput = z
  .object({
    courseId: z.string(),
    couponCode: z
      .string()
      .trim()
      .max(30)
      .nullable()
      .default(null)
      .transform((c) => (c ? c.toUpperCase() : null)),
    email: z.boolean(),
    whatsapp: z.boolean(),
  })
  .refine((a) => a.email || a.whatsapp, { message: 'Pick email, WhatsApp or both' });

// Marketing campaigns. The slug becomes utm_campaign; source and medium are utm tags too.
const tag = z
  .string()
  .trim()
  .toLowerCase()
  .min(1)
  .max(40)
  .regex(/^[a-z0-9_-]+$/, 'Use lowercase letters, numbers, - and _');
const campaignFields = {
  name: z.string().trim().min(1, 'Give the campaign a name').max(100),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, 'The link name needs at least 2 characters')
    .max(60)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and single dashes in the link name'),
  source: tag,
  medium: tag,
  landingPath: z
    .string()
    .trim()
    .max(200)
    .regex(/^\/(?!\/)[A-Za-z0-9\-._~/]*$/, 'The landing page must be a path on this site, like /course-list'),
  startsAt: z.iso.datetime({ offset: true }).nullable(),
  endsAt: z.iso.datetime({ offset: true }).nullable(),
  budget: z.number().nonnegative().max(1e9).nullable(),
  notes: z.string().trim().max(1000),
  couponId: z.string().nullable(),
};
const campaignRules = <T extends { startsAt?: string | null; endsAt?: string | null }>(c: T, ctx: z.RefinementCtx) => {
  if (c.startsAt && c.endsAt && new Date(c.endsAt) <= new Date(c.startsAt)) ctx.addIssue({ code: 'custom', path: ['endsAt'], message: 'The campaign must end after it starts' });
};
export const campaignInput = z
  .object({
    ...campaignFields,
    slug: campaignFields.slug.optional(),
    landingPath: campaignFields.landingPath.default('/'),
    startsAt: campaignFields.startsAt.default(null),
    endsAt: campaignFields.endsAt.default(null),
    budget: campaignFields.budget.default(null),
    notes: campaignFields.notes.default(''),
    couponId: campaignFields.couponId.default(null),
  })
  .superRefine(campaignRules);
export const campaignPatch = z.object(campaignFields).partial().superRefine(campaignRules);
export const campaignSpendInput = z.object({
  day: z.iso.date(),
  amount: z.number().positive('Enter the amount spent').max(1e9),
  note: z.string().trim().max(200).default(''),
});

// A student's star rating for a course they're enrolled in (whole stars, like the display).
export const ratingInput = z.object({ rating: z.number().int().min(1).max(5) });

// An admin enrolling a student in a course or a test series. It's recorded as a paid payment of
// `amount` (0 for a free place), so the Payments page and revenue stay right.
const enrollmentFields = {
  studentId: z.string().min(1),
  courseId: z.string().min(1).optional(),
  testSeriesId: z.string().min(1).optional(),
  amount: z.number().min(0).max(1e7),
  method: z.enum(['card', 'upi', 'netbanking']),
  // A course enrollment's end of access set by hand (null: no end date). Left out, a new
  // enrollment follows the course's validity and an edit keeps the current end.
  expiresAt: z.iso.datetime({ offset: true }).nullable().optional(),
  // The student's numbers: a new enrollment adds them to what the student has; an edit replaces them.
  phone: phoneField.optional(),
  otherPhones: otherPhonesField.optional(),
};
export const enrollmentInput = z
  .object(enrollmentFields)
  .refine((e) => Boolean(e.courseId) !== Boolean(e.testSeriesId), { message: 'Pick a course or a test series' });
export const enrollmentPatch = z
  .object(enrollmentFields)
  .partial()
  .refine((e) => !(e.courseId && e.testSeriesId), { message: 'Pick a course or a test series' });

// A payment is for one thing: a course, a bundle, a test series, a live test series or a study material.
const paymentFields = {
  studentId: z.string(),
  courseId: z.string().min(1).optional(),
  bundleId: z.string().min(1).optional(),
  testSeriesId: z.string().min(1).optional(),
  liveSeriesId: z.string().min(1).optional(),
  studyMaterialId: z.string().min(1).optional(),
  amount: z.number().nonnegative(),
  status: z.enum(['paid', 'pending', 'refunded', 'failed']),
  method: z.enum(['card', 'upi', 'netbanking']),
};
const productCount = (p: { courseId?: string; bundleId?: string; testSeriesId?: string; liveSeriesId?: string; studyMaterialId?: string }) =>
  [p.courseId, p.bundleId, p.testSeriesId, p.liveSeriesId, p.studyMaterialId].filter(Boolean).length;
export const paymentInput = z.object(paymentFields).refine((p) => productCount(p) === 1, { message: 'Pick a course, bundle, test series, live test series or study material' });
export const paymentPatch = z
  .object(paymentFields)
  .partial()
  .refine((p) => productCount(p) <= 1, { message: 'Pick a course, bundle, test series, live test series or study material' });

// Several courses sold together. Publishing needs at least two published courses (checked in the route).
const bundleSlug = z
  .string()
  .trim()
  .toLowerCase()
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and single dashes in the URL');
const bundleFields = {
  title: z.string().trim().min(1, 'Give the bundle a title').max(120),
  slug: bundleSlug,
  description: z.string().trim().max(2000),
  price: z.number().positive('The bundle needs a price').max(1e7),
  courseIds: z.array(z.string()).max(30),
  isPublished: z.boolean(),
};
export const bundleInput = z.object({
  ...bundleFields,
  slug: bundleFields.slug.optional(),
  description: bundleFields.description.default(''),
  isPublished: bundleFields.isPublished.default(false),
});
export const bundlePatch = z.object(bundleFields).partial();

// Mock tests sold like a course: sections → sub-sections → tests. Tests added later reach past
// buyers. Publishing needs a published test in it (checked in the route).
const seriesTitle = z.string().trim().min(1, 'Give every section and sub-section a title').max(120);
const seriesContent = z
  .array(
    z.object({
      sectionId: z.string().min(1),
      title: seriesTitle,
      subsections: z
        .array(
          z.object({
            subsectionId: z.string().min(1),
            title: seriesTitle,
            items: z.array(z.object({ testId: z.string().min(1), isPreviewFree: z.boolean() })).max(200),
          })
        )
        .max(100),
    })
  )
  .max(50);
const testSeriesFields = {
  title: z.string().trim().min(1, 'Give the series a title').max(120),
  slug: bundleSlug,
  description: z.string().max(20_000).transform(sanitizeDescription),
  exam: z.string().trim().max(80),
  thumbnail: imageSrc,
  price: z.number().positive('The series needs a price').max(1e7),
  discount: z.number().min(0).max(100),
  content: seriesContent,
  courseIds: z.array(z.string()).max(50),
  isPublished: z.boolean(),
};
export const testSeriesInput = z.object({
  ...testSeriesFields,
  slug: testSeriesFields.slug.optional(),
  description: testSeriesFields.description.default(''),
  exam: testSeriesFields.exam.default(''),
  thumbnail: testSeriesFields.thumbnail.default(''),
  discount: testSeriesFields.discount.default(0),
  content: testSeriesFields.content.default([]),
  courseIds: testSeriesFields.courseIds.default([]),
  isPublished: testSeriesFields.isPublished.default(false),
});
export const testSeriesPatch = z.object(testSeriesFields).partial();

// Study materials: PDF notes sold like a course, in modules → submodules of File Library PDFs.
// Publishing needs a PDF in it (checked in the route).
const materialTitle = z.string().trim().min(1, 'Give every module and submodule a title').max(120);
const materialContent = z
  .array(
    z.object({
      moduleId: z.string().min(1),
      title: materialTitle,
      submodules: z
        .array(
          z.object({
            submoduleId: z.string().min(1),
            title: materialTitle,
            items: z.array(z.object({ documentId: z.string().regex(/^[a-f0-9]{32}$/, 'Pick PDFs from the File Library'), isPreviewFree: z.boolean() })).max(300),
          })
        )
        .max(100),
    })
  )
  .max(50);
const studyMaterialFields = {
  title: z.string().trim().min(1, 'Give the study material a title').max(120),
  slug: bundleSlug,
  description: z.string().max(20_000).transform(sanitizeDescription),
  exam: z.string().trim().max(80),
  thumbnail: imageSrc,
  price: z.number().positive('The study material needs a price').max(1e7),
  discount: z.number().min(0).max(100),
  content: materialContent,
  courseIds: z.array(z.string()).max(50),
  isPublished: z.boolean(),
};
export const studyMaterialInput = z.object({
  ...studyMaterialFields,
  slug: studyMaterialFields.slug.optional(),
  description: studyMaterialFields.description.default(''),
  exam: studyMaterialFields.exam.default(''),
  thumbnail: studyMaterialFields.thumbnail.default(''),
  discount: studyMaterialFields.discount.default(0),
  content: studyMaterialFields.content.default([]),
  courseIds: studyMaterialFields.courseIds.default([]),
  isPublished: studyMaterialFields.isPublished.default(false),
});
export const studyMaterialPatch = z.object(studyMaterialFields).partial();

export const libraryInput = z.object({ name: z.string().trim().min(1) });
export const libraryPatch = z.object({ name: z.string().trim().min(1), videoIds: z.array(z.string()) }).partial();

// Captions have their own endpoints (they carry a file); the rest is
// facts from Bunny the client can't change.
export const videoPatch = videoMeta
  .pick({ fileName: true, chapters: true })
  .extend({ thumbnailFrame: z.number().int().min(0).max(5) })
  .partial();

export const captionInput = z.object({
  language: z.string().regex(/^[a-z]{2,3}(-[A-Za-z]{2})?$/, 'Pick a language'),
  label: z.string().trim().min(1, 'Give the track a label'),
});

// ---- Mock tests -----------------------------------------------------------

const testSection = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1, 'Give each section a title'),
  marksPerQuestion: z.number().positive().max(100),
  negativeMarks: z.number().min(0).max(100),
});

const mockTestFields = {
  title: z.string().trim().min(1),
  description: z.string().trim().max(2000),
  instructions: z.string().trim().max(5000),
  durationMinutes: z.number().int().min(1).max(600),
  sections: z
    .array(testSection)
    .refine((list) => new Set(list.map((s) => s.id)).size === list.length, 'Section ids must be unique'),
  isPublished: z.boolean(),
  courseId: z.string().min(1).nullable(),
  couponCode: z
    .string()
    .trim()
    .max(30)
    .transform((c) => c.toUpperCase() || null)
    .nullable(),
  exam: z.string().trim().max(80),
  // The educator who may edit it from their panel (null: admins only). Admins set it; educators never can.
  educatorId: z.string().min(1).nullable(),
};
// Publishing also needs questions; the route checks that against the database.
export const mockTestInput = z.object({
  ...mockTestFields,
  description: mockTestFields.description.default(''),
  instructions: mockTestFields.instructions.default(''),
  sections: mockTestFields.sections.default([]),
  isPublished: mockTestFields.isPublished.default(false),
  courseId: mockTestFields.courseId.default(null),
  couponCode: mockTestFields.couponCode.default(null),
  exam: mockTestFields.exam.default(''),
  educatorId: mockTestFields.educatorId.default(null),
});
export const mockTestPatch = z.object(mockTestFields).partial();

const questionFields = z.object({
  sectionId: z.string().min(1),
  text: z.string().trim().max(10_000),
  imageUrl: imageSrc.optional(),
  imagePosition: z.enum(['aboveText', 'belowText', 'belowOptions']).optional(),
  options: z.array(z.string().trim().max(2000)).length(4, 'A question has 4 options'),
  correctIndex: z.number().int().min(0).max(3),
  explanation: z.string().trim().max(10_000),
});

// A question is text with four written options, or (like NTA's papers) an
// image that shows the question and its options, with the text optional.
export const completeQuestion = (q: { text: string; imageUrl?: string | null; options: string[] }, ctx: z.RefinementCtx) => {
  if (!q.text && !q.imageUrl) ctx.addIssue({ code: 'custom', path: ['text'], message: 'Write the question or add an image of it' });
  if (!q.imageUrl && q.options.some((o) => !o)) ctx.addIssue({ code: 'custom', path: ['options'], message: 'Fill in every option' });
};

export const questionInput = questionFields
  .extend({ text: questionFields.shape.text.default(''), explanation: questionFields.shape.explanation.default('') })
  .superRefine(completeQuestion);
export const questionPatch = questionFields.partial();
// An edit's result (patch merged over the stored question) must still be a complete question.
export const editedQuestion = questionFields.pick({ text: true, options: true }).extend({ imageUrl: z.string().nullish() }).superRefine(completeQuestion);

// The full order of a test's questions, each with the section it now sits in.
export const questionOrderInput = z.object({ order: z.array(z.object({ id: z.string(), sectionId: z.string() })) });

// A CSV, or the JSON made by the AI prompt (Markdown + LaTeX strings).
export const questionImportInput = z
  .object({ csv: z.string().max(5_000_000).optional(), json: z.string().max(5_000_000).optional() })
  .refine((v) => Boolean(v.csv?.trim() || v.json?.trim()), 'The file is empty');

export const attemptSave = z.object({
  answers: z.record(z.string(), z.number().int().min(0).max(3)),
  marked: z.array(z.string()).max(1000),
});
// `liveTestId` starts the attempt inside a live mock test (its window and shared deadline apply).
export const attemptStart = z.object({ testId: z.string().min(1), liveTestId: z.string().min(1).optional() });

// ---- File library -----------------------------------------------------------

export const fileCollectionInput = z.object({ name: z.string().trim().min(1, 'Name the collection').max(120) });
export const fileOrderInput = z.object({ fileIds: z.array(z.string().min(1)).max(5000) });

/** Courses, test series or live test series in their new order (Change order). */
export const listOrderInput = z.object({ ids: z.array(z.string().min(1)).max(5000) });
export const libraryFilePatch = z.object({
  title: z.string().trim().min(1, 'Give the file a title').max(200),
  collectionId: z.string().min(1),
}).partial();

// A live mock test: a test held at a fixed time. The route checks the test exists and has questions.
const liveTestFields = {
  title: z.string().trim().min(1, 'Give the live test a title').max(120),
  testId: z.string().min(1, 'Pick the mock test to hold live'),
  startsAt: z.iso.datetime({ offset: true }).transform((v) => new Date(v)),
  entryMinutes: z.number().int().min(1).max(180),
  isFree: z.boolean(),
  isPublished: z.boolean(),
  // The live test series it belongs to; null for a one-off.
  liveSeriesId: z.string().min(1).nullable(),
};
export const liveTestInput = z.object({
  ...liveTestFields,
  entryMinutes: liveTestFields.entryMinutes.default(15),
  isFree: liveTestFields.isFree.default(true),
  isPublished: liveTestFields.isPublished.default(false),
  liveSeriesId: liveTestFields.liveSeriesId.default(null),
});
// Several live tests of a live series scheduled at once: the first at `firstStartsAt`, then one every
// `everyDays` days at the same time, titled "<titlePrefix> <n>" from `firstNumber`.
export const liveTestBulkInput = z.object({
  liveSeriesId: z.string().min(1),
  testIds: z.array(z.string().min(1)).min(1).max(60),
  firstStartsAt: liveTestFields.startsAt,
  everyDays: z.number().int().min(1).max(60),
  titlePrefix: z.string().trim().min(1).max(100),
  firstNumber: z.number().int().min(1).max(999).default(1),
  entryMinutes: liveTestFields.entryMinutes.default(15),
  isFree: liveTestFields.isFree.default(false),
  isPublished: liveTestFields.isPublished.default(false),
});
export const liveTestPatch = z.object(liveTestFields).partial();

// A live test series: a product of its own, sold like a test series; its live tests link to it.
const liveSeriesFields = {
  title: testSeriesFields.title,
  slug: testSeriesFields.slug,
  description: testSeriesFields.description,
  exam: testSeriesFields.exam,
  thumbnail: testSeriesFields.thumbnail,
  // 0 makes it free for everyone signed in (no checkout).
  price: z.number().min(0).max(1e7),
  discount: testSeriesFields.discount,
  courseIds: testSeriesFields.courseIds,
  isPublished: testSeriesFields.isPublished,
};
export const liveSeriesInput = z.object({
  ...liveSeriesFields,
  slug: liveSeriesFields.slug.optional(),
  description: liveSeriesFields.description.default(''),
  exam: liveSeriesFields.exam.default(''),
  thumbnail: liveSeriesFields.thumbnail.default(''),
  discount: liveSeriesFields.discount.default(0),
  courseIds: liveSeriesFields.courseIds.default([]),
  isPublished: liveSeriesFields.isPublished.default(false),
});
export const liveSeriesPatch = z.object(liveSeriesFields).partial();

// An email's wording on the Email Templates page (placeholders are checked against the kind on save).
export const templateFields = z.object({
  subject: z.string().trim().min(1, 'Write a subject').max(150),
  preheader: z.string().trim().max(200),
  heading: z.string().trim().max(150),
  body: z.string().trim().min(1, 'Write the message').max(5000),
  buttonLabel: z.string().trim().min(1, 'Write the button text').max(40),
});

// An expense on the admin Expenses page.
const expenseFields = {
  day: z.iso.date('Pick the date it was paid'),
  amount: z.number().positive('Enter the amount').max(1e9),
  category: z.string().trim().min(1, 'Pick a category').max(60),
  vendor: z.string().trim().max(120),
  paymentMethod: z.enum(['upi', 'card', 'bank', 'cash', 'other', '']),
  reference: z.string().trim().max(80),
  note: z.string().trim().max(1000),
};
export const expenseInput = z.object({
  ...expenseFields,
  vendor: expenseFields.vendor.default(''),
  paymentMethod: expenseFields.paymentMethod.default(''),
  reference: expenseFields.reference.default(''),
  note: expenseFields.note.default(''),
});
export const expensePatch = z.object(expenseFields).partial();

// An admin adding students to a college: accounts picked from the list, and/or people by email
// (pasted from a spreadsheet); unknown emails become student accounts.
export const collegeStudentsAdd = z.object({
  studentIds: z.array(z.string().min(1)).max(2000).default([]),
  people: z
    .array(z.object({ name: z.string().trim().max(120).default(''), email: z.email().transform((e) => e.toLowerCase()) }))
    .max(2000)
    .default([]),
});
export const collegeStudentsRemove = z.object({ studentIds: z.array(z.string().min(1)).min(1).max(2000) });

// The About page (/admin/about-page). The story is rich text, sanitized like course descriptions;
// every card's links are https only (no javascript: or plain http).
const cardLinks = z
  .array(
    z
      .string()
      .trim()
      .max(300)
      .refine((v) => /^https:\/\/[^\s]+$/.test(v), 'Links must start with https://'),
  )
  .max(6, 'Up to 6 links per card');

// The year someone joined: four digits from 1950 to next year, or empty.
const sinceYear = z
  .string()
  .trim()
  .refine((v) => v === '' || (/^\d{4}$/.test(v) && +v >= 1950 && +v <= new Date().getFullYear() + 1), 'Write the year they joined, like 2024');

export const aboutPageInput = z.object({
  heading: z.string().trim().min(1, 'Give the page a heading').max(120),
  intro: z.string().trim().max(400),
  story: z.string().max(20_000).transform(sanitizeDescription),
  mission: z.string().trim().max(300),
  founderName: z.string().trim().max(80),
  founderTitle: z.string().trim().max(120),
  founderImage: imageSrc,
  founderMessage: z.string().trim().max(3000),
  founderLinks: cardLinks,
  teachers: z.array(z.object({ educatorId: z.string().min(1), links: cardLinks, since: sinceYear })).max(50),
  teamHeading: z.string().trim().max(80),
  team: z
    .array(
      z.object({
        id: z.string().min(1).max(40),
        name: z.string().trim().min(1, 'Every team member needs a name').max(80),
        role: z.string().trim().max(80),
        imageUrl: imageSrc,
        bio: z.string().trim().max(1500),
        links: cardLinks,
        since: sinceYear,
      }),
    )
    .max(30),
});

// A ticket on the admin Tickets board. The server sets its number, reporter, position and times.
const ticketFields = {
  type: z.enum(TICKET_TYPES.map((t) => t.value) as [TicketType, ...TicketType[]]),
  title: z.string().trim().min(1, 'Give it a title').max(200),
  description: z.string().max(20_000).transform(sanitizeDescription),
  priority: z.enum(TICKET_PRIORITIES.map((p) => p.value) as [TicketPriority, ...TicketPriority[]]),
  status: z.enum(TICKET_STATUSES as [TicketStatus, ...TicketStatus[]]),
  area: z.string().trim().max(60).refine((a) => a === '' || isPageKey(a), 'Pick a page from the list'),
  steps: z.string().trim().max(5000),
  expected: z.string().trim().max(2000),
  actual: z.string().trim().max(2000),
  closeReason: z.string().trim().max(500),
  // Screenshots, uploaded through /api/uploads first.
  images: z.array(z.string().regex(/^\/api\/uploads\/[\w.-]+$/, 'Upload screenshots, don’t link them')).max(8, 'Up to 8 screenshots'),
  assigneeId: z.string().min(1).nullable(),
};
export const ticketInput = z.object({
  ...ticketFields,
  description: ticketFields.description.default(''),
  priority: ticketFields.priority.default('medium'),
  status: ticketFields.status.default('backlog'),
  area: ticketFields.area.default(''),
  steps: ticketFields.steps.default(''),
  expected: ticketFields.expected.default(''),
  actual: ticketFields.actual.default(''),
  closeReason: ticketFields.closeReason.default(''),
  images: ticketFields.images.default([]),
  assigneeId: ticketFields.assigneeId.default(null),
});
// No defaults: a partial save must never blank fields it didn't send.
export const ticketPatch = z.object(ticketFields).partial();
export const ticketCommentInput = z.object({ body: z.string().trim().min(1, 'Write something first').max(5000) });
export const ticketMove = z.object({ status: ticketFields.status, index: z.number().int().min(0).max(100_000) });

// Staff & roles → Enrollment emails, for one admin. No courses: every purchase.
export const enrollmentAlertInput = z.object({
  mode: z.enum(['off', 'instant', 'daily']),
  courseIds: z.array(z.string().min(1)).max(500).default([]),
});

// "Duplicate" a course: the copy's title, and (admins) whether it joins the original's test and live series.
export const courseDuplicateInput = z.object({
  title: z.string().trim().min(1, 'Give the copy a title').max(200),
  includeSeries: z.boolean().default(false),
});

export const materialDuplicateInput = z.object({
  title: z.string().trim().min(1, 'Give the copy a title').max(200),
  includeCourses: z.boolean().default(false),
});

export const mockTestDuplicateInput = z.object({
  title: z.string().trim().min(1, 'Give the copy a title').max(200),
});

/** Start viewing the site as a student: any student (null), or a particular one (full admins only). */
export const viewAsInput = z.object({ studentId: z.string().min(1).nullable().default(null) });
