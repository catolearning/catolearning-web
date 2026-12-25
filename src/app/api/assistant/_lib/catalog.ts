import { z } from 'zod';
import * as aboutPage from '@/app/api/about-page/route';
import * as activity from '@/app/api/activity/route';
import * as announcement from '@/app/api/announcement/route';
import * as bin from '@/app/api/bin/route';
import * as binRestore from '@/app/api/bin/[id]/restore/route';
import * as bundles from '@/app/api/bundles/route';
import * as bundle from '@/app/api/bundles/[id]/route';
import * as campaigns from '@/app/api/campaigns/route';
import * as campaign from '@/app/api/campaigns/[id]/route';
import * as campaignSpends from '@/app/api/campaigns/[id]/spends/route';
import * as campaignSpend from '@/app/api/campaigns/[id]/spends/[spendId]/route';
import * as colleges from '@/app/api/colleges/route';
import * as college from '@/app/api/colleges/[id]/route';
import * as collegeStudents from '@/app/api/colleges/[id]/students/route';
import * as collegeAdd from '@/app/api/colleges/[id]/add-students/route';
import * as collegeRemove from '@/app/api/colleges/[id]/remove-students/route';
import * as coupons from '@/app/api/coupons/route';
import * as coupon from '@/app/api/coupons/[id]/route';
import * as courses from '@/app/api/courses/route';
import * as course from '@/app/api/courses/[id]/route';
import * as courseAnalytics from '@/app/api/courses/[id]/analytics/route';
import * as courseDuplicate from '@/app/api/courses/[id]/duplicate/route';
import * as courseReview from '@/app/api/courses/[id]/review/route';
import * as coursesOrder from '@/app/api/courses/order/route';
import * as dashboard from '@/app/api/dashboard/admin/route';
import * as educators from '@/app/api/educators/route';
import * as educator from '@/app/api/educators/[id]/route';
import * as enrollments from '@/app/api/enrollments/route';
import * as enrollment from '@/app/api/enrollments/[id]/route';
import * as expenses from '@/app/api/expenses/route';
import * as expense from '@/app/api/expenses/[id]/route';
import * as expensesImport from '@/app/api/expenses/import/route';
import * as expensesSummary from '@/app/api/expenses/summary/route';
import * as fileCollections from '@/app/api/file-collections/route';
import * as fileCollection from '@/app/api/file-collections/[id]/route';
import * as fileCollectionGrants from '@/app/api/file-collections/[id]/grants/route';
import * as fileCollectionOrder from '@/app/api/file-collections/[id]/order/route';
import * as files from '@/app/api/files/route';
import * as file from '@/app/api/files/[id]/route';
import * as fileApproval from '@/app/api/files/[id]/approval/route';
import * as libraries from '@/app/api/libraries/route';
import * as library from '@/app/api/libraries/[id]/route';
import * as libraryGrants from '@/app/api/libraries/[id]/grants/route';
import * as libraryApprovals from '@/app/api/library-approvals/route';
import * as liveSeriesList from '@/app/api/live-series/route';
import * as liveSeries from '@/app/api/live-series/[id]/route';
import * as liveSeriesOrder from '@/app/api/live-series/order/route';
import * as liveTests from '@/app/api/live-tests/route';
import * as liveTest from '@/app/api/live-tests/[id]/route';
import * as liveTestsBulk from '@/app/api/live-tests/bulk/route';
import * as logs from '@/app/api/logs/route';
import * as logStats from '@/app/api/logs/stats/route';
import * as announcements from '@/app/api/marketing/announcements/route';
import * as followUps from '@/app/api/marketing/follow-ups/route';
import * as followUpRemind from '@/app/api/marketing/follow-ups/[id]/remind/route';
import * as messages from '@/app/api/marketing/messages/route';
import * as messagesSent from '@/app/api/marketing/messages/sent/route';
import * as templates from '@/app/api/message-templates/route';
import * as template from '@/app/api/message-templates/[kind]/route';
import * as mockTests from '@/app/api/mock-tests/route';
import * as mockTest from '@/app/api/mock-tests/[id]/route';
import * as mockTestAttempts from '@/app/api/mock-tests/[id]/attempts/route';
import * as mockTestDuplicate from '@/app/api/mock-tests/[id]/duplicate/route';
import * as questions from '@/app/api/mock-tests/[id]/questions/route';
import * as question from '@/app/api/mock-tests/[id]/questions/[questionId]/route';
import * as questionsImport from '@/app/api/mock-tests/[id]/questions/import/route';
import * as questionsOrder from '@/app/api/mock-tests/[id]/questions/order/route';
import * as mockTestReview from '@/app/api/mock-tests/[id]/review/route';
import * as mockTestSection from '@/app/api/mock-tests/[id]/sections/[sectionId]/route';
import * as payments from '@/app/api/payments/route';
import * as payment from '@/app/api/payments/[id]/route';
import * as marketingStats from '@/app/api/stats/marketing/route';
import * as students from '@/app/api/students/route';
import * as student from '@/app/api/students/[id]/route';
import * as studyMaterials from '@/app/api/study-materials/route';
import * as studyMaterial from '@/app/api/study-materials/[id]/route';
import * as studyMaterialDuplicate from '@/app/api/study-materials/[id]/duplicate/route';
import * as studyMaterialsOrder from '@/app/api/study-materials/order/route';
import * as systemAlerts from '@/app/api/system/alerts/route';
import * as systemBilling from '@/app/api/system/billing/route';
import * as systemBunny from '@/app/api/system/bunny/route';
import * as systemHealth from '@/app/api/system/health/route';
import * as systemUptime from '@/app/api/system/uptime/route';
import * as testSeriesList from '@/app/api/test-series/route';
import * as testSeries from '@/app/api/test-series/[id]/route';
import * as testSeriesOrder from '@/app/api/test-series/order/route';
import * as testimonials from '@/app/api/testimonials/route';
import * as testimonial from '@/app/api/testimonials/[id]/route';
import * as tickets from '@/app/api/tickets/route';
import * as ticket from '@/app/api/tickets/[id]/route';
import * as ticketComments from '@/app/api/tickets/[id]/comments/route';
import * as ticketMoveRoute from '@/app/api/tickets/[id]/move/route';
import * as videos from '@/app/api/videos/route';
import * as video from '@/app/api/videos/[id]/route';
import * as videoApproval from '@/app/api/videos/[id]/approval/route';
import { prisma } from '@/server/db';
import { parseQuestionJson } from '@/server/mockTests';
import * as schemas from '@/server/schemas';
import { activeEnrollment } from '@/server/validity';
import { PLAIN_QUESTION_RULES } from '@/shared/questionRules';

// Everything Claude can read or propose, one entry per admin API route. It's an allowlist: a route
// that isn't here doesn't exist for Claude. Left out on purpose: staff and roles, enrollment email
// settings, View as, deleting for good from the Bin, every upload, and an email's full HTML.
// To let Claude use a new admin route, add it here (and to RULES in src/server/permissions.ts).

export type Handler = (req: Request, ctx: { params: Promise<unknown> }) => Promise<Response>;
export type Data = Record<string, unknown>;
export type Params = Record<string, string>;
/** Reads another action's data as the same admin (null when it isn't there). */
export type Load = (action: string, params?: Params, query?: Params) => Promise<unknown>;

export interface StepDraft {
  action: string;
  params: Params;
  query: Params;
  body: Data | null;
}

export interface Action {
  name: string;
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  handler: Handler;
  /** What it does, as a heading on the approval page and for Claude ("Edit a coupon"). */
  title: string;
  /** Rules Claude must know. */
  notes?: string;
  /** Query fields it takes, with what each means. */
  query?: Record<string, string>;
  // Reading
  /** The site's own content, no one's personal details: text isn't searched for emails and phones. */
  plain?: boolean;
  /** The key holding the rows, when the reply isn't the list itself. */
  rows?: string;
  /** The route pages by itself, with this name for the page number. */
  paged?: 'page' | 'pageNo';
  // Changing
  body?: z.ZodType;
  /** What Claude sends turned into the body the route takes. */
  toBody?: (body: Data) => Data;
  /** The thing as it is now: for old → new, and to notice it changed since the proposal. */
  before?: (load: Load, params: Params) => Promise<unknown>;
  /** `before` in the shape of the body, where the names differ. */
  current?: (before: Data) => Data;
  /** The route replaces the whole record: whatever Claude leaves out is filled in from `current`. */
  replaces?: boolean;
  /** Deleting goes to the Bin (restorable) rather than for good. */
  toBin?: boolean;
  /** Problems found when it's proposed, beyond the schema. */
  check?: (step: StepDraft, load: Load, earlier: StepDraft[]) => Promise<string[]>;
  /** What the admin must notice before approving, beyond publishing, prices and deletions. */
  warn?: (step: StepDraft, before: Data | null) => Promise<string | null> | string | null;
  /** Where to see the result in the panel. */
  open?: (id: string) => string;
}

const byId =
  (action: string, query?: Params) =>
  (load: Load, params: Params): Promise<unknown> =>
    load(action, { id: params.id }, query);
const inList =
  (action: string, key = 'id', idField = '_id') =>
  async (load: Load, params: Params): Promise<unknown> => {
    const reply = await load(action);
    const list = Array.isArray(reply) ? reply : ((reply as { rows?: unknown[] } | null)?.rows ?? []);
    return (list as Data[]).find((row) => row[idField] === params[key]) ?? null;
  };

const get = (name: string, path: string, module: { GET: Handler }, title: string, extra: Partial<Action> = {}): Action => ({
  name,
  method: 'GET',
  path,
  handler: module.GET,
  title,
  ...extra,
});
const change = (name: string, method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, handler: Handler, title: string, extra: Partial<Action> = {}): Action => ({
  name,
  method,
  path,
  handler,
  title,
  ...extra,
});

const TIMES = 'Times are ISO 8601 with an offset; admins mean India time (+05:30).';
const IMAGES = 'Images can’t be uploaded here: use one already on the site ("/api/uploads/…" or "/assets/…" as other items show), or leave it for the admin to add.';
const PAGE = { q: 'Search words' };
const DATE = 'only the last 1, 7, 30, 90 or 365 days';

const id = (value: unknown) => (value as { _id?: string } | null)?._id ?? null;

/** A course as its own form would send it: signed player links never leave the server. */
export const courseBody = (before: Data): Data => ({
  ...before,
  slug: before.slug,
  coEducatorIds: ((before.coEducators as Data[]) ?? []).map(id),
  courseContent: hidePlayerLinks(before.courseContent),
});

type LessonLike = { lessonUrl?: string | null; videoMeta?: { videoId?: string } };
/** Bunny lessons keep no link of their own (it's signed per request), so it reads as null. */
export function hidePlayerLinks(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(hidePlayerLinks);
  if (!value || typeof value !== 'object') return value;
  const lesson = value as LessonLike;
  const entries = Object.entries(value).map(([key, item]) => [key, hidePlayerLinks(item)] as const);
  return Object.fromEntries(entries.map(([key, item]) => [key, key === 'lessonUrl' && lesson.videoMeta?.videoId ? null : item]));
}

const COURSE_NOTES = `courseContent is modules → submodules → lessons, each with an id you make up for new ones (keep existing ids: students' progress is stored by lessonId) and its order from 1. A lesson's video comes from list_videos: copy its fileName, videoId, durationSeconds, status, thumbnailFrame, chapters and captions into videoMeta, set lessonUrl to null, and lessonDuration to its minutes. To change the lessons, read the course first and send courseContent whole. ${IMAGES}`;

/** One question as Claude reads it off a paper. `answerSource` shows on the approval page. */
export const importedQuestions = z.object({
  questions: z
    .array(
      z.object({
        section: z.string().trim().min(1),
        question: z.string().min(1),
        options: z.array(z.string()).length(4),
        answer: z.enum(['A', 'B', 'C', 'D']),
        answerSource: z.enum(['answer_key', 'worked_out']).describe('answer_key: the paper or its key gives this answer. worked_out: you solved it yourself'),
        explanation: z.string(),
      })
    )
    .min(1)
    .max(100),
});
const importBody = (body: Data) => ({ json: JSON.stringify({ questions: body.questions }) });

const REF = /^\{\{(\d+)\.[\w.]+\}\}$/;

/** The section titles of the test the questions go to: one made earlier in the same change, or an existing one. */
async function sectionsOf(step: StepDraft, load: Load, earlier: StepDraft[]): Promise<string[]> {
  const ref = REF.exec(step.params.id);
  const test = ref ? earlier[Number(ref[1]) - 1]?.body : ((await load('get_mock_test', { id: step.params.id })) as Data | null);
  return ((test?.sections as { title: string }[]) ?? []).map((s) => s.title.trim().toLowerCase());
}

const ORDER = 'ids is every item’s id in the new order, none left out.';

const ACTIONS: Action[] = [
  // ---- Overview
  get('get_dashboard', '/api/dashboard/admin', dashboard, 'The dashboard’s numbers'),
  get('get_marketing_report', '/api/stats/marketing', marketingStats, 'Marketing report: sign-ups, sales and where they came from', { query: { days: 'How many days back' } }),
  get('get_home_announcement', '/api/announcement', announcement, 'The home page’s announcement line', { plain: true }),
  change('set_home_announcement', 'PUT', '/api/announcement', announcement.PUT, 'Change the home page’s announcement line', {
    body: schemas.heroAnnouncementInput,
    before: (load) => load('get_home_announcement'),
    replaces: true,
    notes: 'Real news only: no countdowns or false urgency. href is a path on this site, or empty.',
    warn: (step) => (step.body?.active ? 'Shows on the home page to every visitor.' : null),
  }),

  // ---- Courses
  get('list_courses', '/api/courses', courses, 'Courses, drafts included', {
    plain: true,
    query: { search: 'Words in the title', educatorId: 'One educator’s courses', published: 'true: only courses on sale', lessons: '"titles" adds the lesson titles' },
  }),
  get('get_course', '/api/courses/:id', course, 'One course with its lessons', { plain: true }),
  get('get_course_analytics', '/api/courses/:id/analytics', courseAnalytics, 'How each lesson of a course is watched and completed'),
  change('create_course', 'POST', '/api/courses', courses.POST, 'Create a course', { body: schemas.courseInput, notes: `Make it a draft (isPublished false) unless asked otherwise. ${COURSE_NOTES}`, open: (x) => `/admin/courses/${x}` }),
  change('update_course', 'PATCH', '/api/courses/:id', course.PATCH, 'Edit a course', {
    body: schemas.courseInput,
    before: byId('get_course'),
    current: courseBody,
    replaces: true,
    notes: COURSE_NOTES,
    open: (x) => `/admin/courses/${x}`,
  }),
  change('duplicate_course', 'POST', '/api/courses/:id/duplicate', courseDuplicate.POST, 'Duplicate a course as a new draft', { body: schemas.courseDuplicateInput, before: byId('get_course'), open: (x) => `/admin/courses/${x}` }),
  change('review_course', 'POST', '/api/courses/:id/review', courseReview.POST, 'Answer an educator’s course submission', {
    body: schemas.courseReviewInput,
    before: byId('get_course'),
    notes: 'return sends it back with a note; apply puts the changes to a listed course live. A submitted draft is approved by publishing it (update_course).',
    warn: (step) => (step.body?.action === 'apply' ? 'Puts the educator’s changes live for students. Look at them on the course’s page first.' : null),
  }),
  change('delete_course', 'DELETE', '/api/courses/:id', course.DELETE, 'Delete a course', { before: byId('get_course'), toBin: true, notes: 'A course with enrollments can’t be deleted: unpublish it.' }),
  change('order_courses', 'PUT', '/api/courses/order', coursesOrder.PUT, 'Change the order of the courses', { body: schemas.listOrderInput, notes: ORDER }),

  // ---- Bundles
  get('list_bundles', '/api/bundles', bundles, 'Course bundles', { plain: true, query: { courseId: 'Only bundles with this course' } }),
  get('get_bundle', '/api/bundles/:id', bundle, 'One bundle', { plain: true }),
  change('create_bundle', 'POST', '/api/bundles', bundles.POST, 'Create a bundle', { body: schemas.bundleInput, notes: 'Publishing needs two or more published courses.' }),
  change('update_bundle', 'PATCH', '/api/bundles/:id', bundle.PATCH, 'Edit a bundle', { body: schemas.bundlePatch, before: byId('get_bundle'), current: (b) => ({ ...b, courseIds: b.courseIds ?? ((b.courses as Data[]) ?? []).map(id) }) }),
  change('delete_bundle', 'DELETE', '/api/bundles/:id', bundle.DELETE, 'Delete a bundle', { before: byId('get_bundle'), toBin: true }),

  // ---- Mock tests
  get('list_mock_tests', '/api/mock-tests', mockTests, 'Mock tests, drafts included', { plain: true }),
  get('get_mock_test', '/api/mock-tests/:id', mockTest, 'One mock test: its details and sections, without questions', { plain: true }),
  get('get_mock_test_questions', '/api/mock-tests/:id', mockTest, 'A mock test’s questions with their answers', { plain: true, query: { full: 'Always 1 (added for you)' }, rows: 'questions' }),
  get('list_mock_test_attempts', '/api/mock-tests/:id/attempts', mockTestAttempts, 'Who took a mock test, and their scores'),
  change('create_mock_test', 'POST', '/api/mock-tests', mockTests.POST, 'Create a mock test (a draft)', {
    body: schemas.mockTestInput,
    notes:
      'Always made as a draft. Give every section: id (make one up, like "paper-1"), title as printed on the paper, marksPerQuestion and negativeMarks (the marks taken off, as a positive number; 0 for none). Take the duration and marks from the paper; ask the admin if it doesn’t say. Add its questions in the same change with import_questions, id "{{1._id}}".',
    check: async (step) => (step.body?.isPublished ? ['A new mock test is always a draft: leave isPublished out, and propose publishing after its questions are in'] : []),
    open: (x) => `/admin/mock-tests/${x}`,
  }),
  change('import_questions', 'POST', '/api/mock-tests/:id/questions/import', questionsImport.POST, 'Add questions to a mock test', {
    body: importedQuestions,
    toBody: importBody,
    before: byId('get_mock_test'),
    notes: [
      'For a question paper the admin gives you (a PDF or photos), or questions they ask you to write. Send up to 100 questions a step, in the paper’s order; for long papers add steps in batches of about 25 with complete: false, then complete: true with expectedQuestions. "section" must be one of the test’s section titles.',
      ...PLAIN_QUESTION_RULES,
      'Never guess silently: mark every answer you worked out yourself with answerSource "worked_out".',
    ].join('\n'),
    check: async (step, load, earlier) => {
      const errors = parseQuestionJson(importBody(step.body!).json).errors.map((e) => e.message);
      const titles = await sectionsOf(step, load, earlier);
      const unknown = [...new Set((step.body!.questions as { section: string }[]).map((q) => q.section.trim()))].filter((s) => !titles.includes(s.toLowerCase()));
      if (unknown.length) errors.push(`The test has no section called ${unknown.map((s) => `"${s}"`).join(', ')}. Use its section titles, or add the section with its marks first`);
      return errors;
    },
    open: (x) => `/admin/mock-tests/${x}`,
  }),
  change('update_mock_test', 'PATCH', '/api/mock-tests/:id', mockTest.PATCH, 'Edit a mock test', {
    body: schemas.mockTestPatch,
    before: byId('get_mock_test'),
    current: (t) => ({ ...t, educatorId: id(t.educator) }),
    notes: 'Only what you send changes; sections are sent whole, with their ids. Publishing needs questions in every section.',
    open: (x) => `/admin/mock-tests/${x}`,
  }),
  change('add_question', 'POST', '/api/mock-tests/:id/questions', questions.POST, 'Add one question to a mock test', { body: schemas.questionInput, before: byId('get_mock_test'), notes: 'correctIndex is 0 for A to 3 for D.' }),
  change('update_question', 'PATCH', '/api/mock-tests/:id/questions/:questionId', question.PATCH, 'Edit a question', {
    body: schemas.questionPatch,
    before: async (load, params) => (((await load('get_mock_test_questions', { id: params.id })) as Data | null)?.questions as Data[] | undefined)?.find((q) => q._id === params.questionId) ?? null,
    notes: 'correctIndex is 0 for A to 3 for D. Attempts already submitted keep their scores.',
  }),
  change('delete_question', 'DELETE', '/api/mock-tests/:id/questions/:questionId', question.DELETE, 'Delete a question', {
    before: async (load, params) => (((await load('get_mock_test_questions', { id: params.id })) as Data | null)?.questions as Data[] | undefined)?.find((q) => q._id === params.questionId) ?? null,
    toBin: true,
  }),
  change('order_questions', 'PATCH', '/api/mock-tests/:id/questions/order', questionsOrder.PATCH, 'Change the order of a mock test’s questions', { body: schemas.questionOrderInput, before: byId('get_mock_test'), notes: 'Every question, each with its section.' }),
  change('delete_test_section', 'DELETE', '/api/mock-tests/:id/sections/:sectionId', mockTestSection.DELETE, 'Delete a section of a mock test', {
    before: byId('get_mock_test'),
    query: { moveTo: 'Another section’s id: its questions move there first. Left out, they go to the Bin with the section' },
    toBin: true,
  }),
  change('duplicate_mock_test', 'POST', '/api/mock-tests/:id/duplicate', mockTestDuplicate.POST, 'Duplicate a mock test as a new draft', { body: schemas.mockTestDuplicateInput, before: byId('get_mock_test'), open: (x) => `/admin/mock-tests/${x}` }),
  change('review_mock_test', 'POST', '/api/mock-tests/:id/review', mockTestReview.POST, 'Answer an educator’s mock test submission', {
    body: schemas.courseReviewInput,
    before: byId('get_mock_test'),
    warn: (step) => (step.body?.action === 'apply' ? 'Puts the educator’s changes live for students. Look at them on the test’s page first.' : null),
  }),
  change('delete_mock_test', 'DELETE', '/api/mock-tests/:id', mockTest.DELETE, 'Delete a mock test', {
    before: byId('get_mock_test'),
    query: { force: '1 deletes it with the attempts students made on it' },
    toBin: true,
    warn: (_step, before) => (before?.attemptCount ? `${before.attemptCount} attempt(s) by students go with it, with their scores.` : null),
  }),

  // ---- Test series and live tests
  get('list_test_series', '/api/test-series', testSeriesList, 'Test series', { plain: true }),
  get('get_test_series', '/api/test-series/:id', testSeries, 'One test series', { plain: true }),
  change('create_test_series', 'POST', '/api/test-series', testSeriesList.POST, 'Create a test series', { body: schemas.testSeriesInput, notes: `content is sections → subsections → items { testId, isPreviewFree }, with ids you make up. Publishing needs a published test in it. ${IMAGES}`, open: (x) => `/admin/test-series/${x}` }),
  change('update_test_series', 'PATCH', '/api/test-series/:id', testSeries.PATCH, 'Edit a test series', { body: schemas.testSeriesPatch, before: byId('get_test_series'), notes: 'Only what you send changes; content is sent whole.', open: (x) => `/admin/test-series/${x}` }),
  change('delete_test_series', 'DELETE', '/api/test-series/:id', testSeries.DELETE, 'Delete a test series', { before: byId('get_test_series'), toBin: true, warn: () => 'Its tests become free for everyone unless another published series has them.' }),
  change('order_test_series', 'PUT', '/api/test-series/order', testSeriesOrder.PUT, 'Change the order of the test series', { body: schemas.listOrderInput, notes: ORDER }),
  get('list_live_tests', '/api/live-tests', liveTests, 'Live mock tests', { plain: true }),
  get('get_live_test', '/api/live-tests/:id', liveTest, 'One live mock test', { plain: true }),
  change('create_live_test', 'POST', '/api/live-tests', liveTests.POST, 'Schedule a live mock test', { body: schemas.liveTestInput, notes: TIMES }),
  change('schedule_live_tests', 'POST', '/api/live-tests/bulk', liveTestsBulk.POST, 'Schedule several live tests of a live series', { body: schemas.liveTestBulkInput, notes: TIMES }),
  change('update_live_test', 'PATCH', '/api/live-tests/:id', liveTest.PATCH, 'Edit a live mock test', { body: schemas.liveTestPatch, before: byId('get_live_test'), notes: TIMES }),
  change('delete_live_test', 'DELETE', '/api/live-tests/:id', liveTest.DELETE, 'Delete a live mock test', { before: byId('get_live_test'), toBin: true }),
  get('list_live_series', '/api/live-series', liveSeriesList, 'Live test series', { plain: true }),
  get('get_live_series', '/api/live-series/:id', liveSeries, 'One live test series', { plain: true }),
  change('create_live_series', 'POST', '/api/live-series', liveSeriesList.POST, 'Create a live test series', { body: schemas.liveSeriesInput, notes: `Price 0 makes it free for everyone signed in. ${IMAGES}` }),
  change('update_live_series', 'PATCH', '/api/live-series/:id', liveSeries.PATCH, 'Edit a live test series', { body: schemas.liveSeriesPatch, before: byId('get_live_series') }),
  change('delete_live_series', 'DELETE', '/api/live-series/:id', liveSeries.DELETE, 'Delete a live test series', { before: byId('get_live_series'), toBin: true }),
  change('order_live_series', 'PUT', '/api/live-series/order', liveSeriesOrder.PUT, 'Change the order of the live test series', { body: schemas.listOrderInput, notes: ORDER }),

  // ---- Study materials and the libraries
  get('list_study_materials', '/api/study-materials', studyMaterials, 'Study materials', { plain: true }),
  get('get_study_material', '/api/study-materials/:id', studyMaterial, 'One study material', { plain: true }),
  change('create_study_material', 'POST', '/api/study-materials', studyMaterials.POST, 'Create a study material', { body: schemas.studyMaterialInput, notes: `content is modules → submodules → items { documentId, isPreviewFree }; documentId is a file’s _id from list_files. ${IMAGES}`, open: (x) => `/admin/study-materials/${x}` }),
  change('update_study_material', 'PATCH', '/api/study-materials/:id', studyMaterial.PATCH, 'Edit a study material', { body: schemas.studyMaterialPatch, before: byId('get_study_material'), notes: 'Only what you send changes; content is sent whole.', open: (x) => `/admin/study-materials/${x}` }),
  change('duplicate_study_material', 'POST', '/api/study-materials/:id/duplicate', studyMaterialDuplicate.POST, 'Duplicate a study material as a new draft', { body: schemas.materialDuplicateInput, before: byId('get_study_material'), open: (x) => `/admin/study-materials/${x}` }),
  change('delete_study_material', 'DELETE', '/api/study-materials/:id', studyMaterial.DELETE, 'Delete a study material', { before: byId('get_study_material'), toBin: true }),
  change('order_study_materials', 'PUT', '/api/study-materials/order', studyMaterialsOrder.PUT, 'Change the order of the study materials', { body: schemas.listOrderInput, notes: ORDER }),
  get('list_video_collections', '/api/libraries', libraries, 'Video Library collections', { plain: true }),
  get('get_video_collection', '/api/libraries/:id', library, 'One video collection', { plain: true }),
  get('get_video_collection_educators', '/api/libraries/:id/grants', libraryGrants, 'Educators who can use a video collection'),
  get('list_videos', '/api/videos', videos, 'Videos in the Video Library', { plain: true, query: { libraryId: 'Only one collection’s videos' } }),
  change('create_video_collection', 'POST', '/api/libraries', libraries.POST, 'Create a video collection', { body: schemas.libraryInput }),
  change('update_video_collection', 'PATCH', '/api/libraries/:id', library.PATCH, 'Edit a video collection', { body: schemas.libraryPatch, before: byId('get_video_collection'), notes: 'videoIds only reorders: the same videos, none added or left out.' }),
  change('set_video_collection_educators', 'PUT', '/api/libraries/:id/grants', libraryGrants.PUT, 'Change which educators can use a video collection', { body: schemas.collectionGrantsInput, before: async (load, params) => ({ grants: await load('get_video_collection_educators', params) }), notes: 'grants is the whole list: anyone left out loses access.' }),
  change('delete_video_collection', 'DELETE', '/api/libraries/:id', library.DELETE, 'Delete a video collection', { before: byId('get_video_collection'), toBin: true, warn: () => 'Its videos go with it.' }),
  change('update_video', 'PATCH', '/api/videos/:id', video.PATCH, 'Edit a video’s name, chapters or thumbnail frame', { body: schemas.videoPatch, before: inList('list_videos') }),
  change('review_video', 'POST', '/api/videos/:id/approval', videoApproval.POST, 'Approve or reject an educator’s video', { body: schemas.approvalInput, before: inList('list_videos') }),
  change('delete_video', 'DELETE', '/api/videos/:id', video.DELETE, 'Delete a video', { before: inList('list_videos'), toBin: true }),
  get('list_file_collections', '/api/file-collections', fileCollections, 'File Library collections', { plain: true }),
  get('get_file_collection', '/api/file-collections/:id', fileCollection, 'One file collection', { plain: true }),
  get('get_file_collection_educators', '/api/file-collections/:id/grants', fileCollectionGrants, 'Educators who can use a file collection'),
  get('list_files', '/api/files', files, 'PDFs in the File Library', { plain: true, query: { collectionId: 'Only one collection’s files' } }),
  change('create_file_collection', 'POST', '/api/file-collections', fileCollections.POST, 'Create a file collection', { body: schemas.fileCollectionInput }),
  change('rename_file_collection', 'PATCH', '/api/file-collections/:id', fileCollection.PATCH, 'Rename a file collection', { body: schemas.fileCollectionInput, before: byId('get_file_collection') }),
  change('set_file_collection_educators', 'PUT', '/api/file-collections/:id/grants', fileCollectionGrants.PUT, 'Change which educators can use a file collection', { body: schemas.collectionGrantsInput, before: async (load, params) => ({ grants: await load('get_file_collection_educators', params) }), notes: 'grants is the whole list: anyone left out loses access.' }),
  change('order_files', 'PUT', '/api/file-collections/:id/order', fileCollectionOrder.PUT, 'Change the order of a collection’s files', { body: schemas.fileOrderInput, before: byId('get_file_collection'), notes: 'fileIds is every file’s id in the new order.' }),
  change('delete_file_collection', 'DELETE', '/api/file-collections/:id', fileCollection.DELETE, 'Delete a file collection', { before: byId('get_file_collection'), toBin: true, warn: () => 'Its files go with it.' }),
  change('update_file', 'PATCH', '/api/files/:id', file.PATCH, 'Rename or move a file', { body: schemas.libraryFilePatch, before: inList('list_files') }),
  change('review_file', 'POST', '/api/files/:id/approval', fileApproval.POST, 'Approve or reject an educator’s file', { body: schemas.approvalInput, before: inList('list_files') }),
  change('delete_file', 'DELETE', '/api/files/:id', file.DELETE, 'Delete a file', { before: inList('list_files'), toBin: true }),
  get('list_waiting_uploads', '/api/library-approvals', libraryApprovals, 'Educators’ uploads waiting for approval'),

  // ---- People
  get('list_students', '/api/students', students, 'Students', { paged: 'page', rows: 'rows', query: { ...PAGE, id: 'One student by id', college: 'A college’s id, or "none"', enrolled: 'yes or no', date: `Joined: ${DATE}` } }),
  change('create_student', 'POST', '/api/students', students.POST, 'Add a student', { body: schemas.studentInput.extend({ collegeId: z.string().min(1).nullable().optional() }), notes: 'Needs the email the admin typed: emails are hidden from you.' }),
  change('update_student', 'PATCH', '/api/students/:id', student.PATCH, 'Edit a student', {
    body: schemas.studentPatch,
    before: async (load, params) => ((await load('list_students', {}, { page: '1', id: params.id })) as { rows: Data[] } | null)?.rows[0] ?? null,
    current: (s) => ({ ...s, collegeId: id(s.college) }),
    notes: 'otherPhones is text, one number per line ("Mother: 98470 12345"), and replaces them all.',
  }),
  change('delete_student', 'DELETE', '/api/students/:id', student.DELETE, 'Delete a student’s account', {
    before: async (load, params) => ((await load('list_students', {}, { page: '1', id: params.id })) as { rows: Data[] } | null)?.rows[0] ?? null,
    warn: () => 'The student loses their account, progress and results.',
  }),
  get('list_colleges', '/api/colleges', colleges, 'Colleges'),
  get('get_college', '/api/colleges/:id', college, 'One college'),
  get('list_college_students', '/api/colleges/:id/students', collegeStudents, 'A college’s students'),
  change('create_college', 'POST', '/api/colleges', colleges.POST, 'Add a college', { body: schemas.collegeInput, open: (x) => `/admin/colleges/${x}` }),
  change('update_college', 'PATCH', '/api/colleges/:id', college.PATCH, 'Edit a college', { body: schemas.collegePatch, before: byId('get_college') }),
  change('add_college_students', 'POST', '/api/colleges/:id/add-students', collegeAdd.POST, 'Add students to a college', { body: schemas.collegeStudentsAdd, before: byId('get_college'), warn: () => 'A student in another college moves to this one; an email with no account gets a new one.' }),
  change('remove_college_students', 'POST', '/api/colleges/:id/remove-students', collegeRemove.POST, 'Remove students from a college (their accounts stay)', { body: schemas.collegeStudentsRemove, before: byId('get_college') }),
  change('delete_college', 'DELETE', '/api/colleges/:id', college.DELETE, 'Delete a college', { before: byId('get_college'), toBin: true }),
  get('list_educators', '/api/educators', educators, 'Educators'),
  change('create_educator', 'POST', '/api/educators', educators.POST, 'Add an educator', { body: schemas.educatorInput, notes: IMAGES, warn: (step) => (step.body?.signInEmail ? 'That Google account can sign in to the educator panel.' : null) }),
  change('update_educator', 'PATCH', '/api/educators/:id', educator.PATCH, 'Edit an educator', {
    body: schemas.educatorPatch,
    before: inList('list_educators'),
    current: (e) => ({ ...e, signInEmail: (e.account as { email?: string } | null)?.email ?? '' }),
    warn: (step) => (step.body && 'signInEmail' in step.body ? 'Changes who can sign in to this educator’s panel.' : null),
  }),
  change('delete_educator', 'DELETE', '/api/educators/:id', educator.DELETE, 'Delete an educator', { before: inList('list_educators'), toBin: true }),

  // ---- Money
  get('list_enrollments', '/api/enrollments', enrollments, 'Enrollments', { paged: 'page', rows: 'rows', query: { ...PAGE, course: 'A course’s id, or series: and a test series’ id', kind: 'course or testSeries', payment: 'paid, pending, refunded, failed or none', date: DATE } }),
  change('create_enrollment', 'POST', '/api/enrollments', enrollments.POST, 'Enroll a student', { body: schemas.enrollmentInput, notes: 'Recorded as a paid payment of `amount` rupees (0 for a free place).', warn: () => 'Gives the student access now and records a paid payment.' }),
  change('update_enrollment', 'PATCH', '/api/enrollments/:id', enrollment.PATCH, 'Edit an enrollment', {
    body: schemas.enrollmentPatch,
    before: inList('list_enrollments'),
    current: (e) => ({ ...e, ...(e.studentPhones as Data), amount: (e.payment as Data | null)?.amount, method: (e.payment as Data | null)?.method }),
    warn: () => 'Can change what the student has access to.',
  }),
  change('delete_enrollment', 'DELETE', '/api/enrollments/:id', enrollment.DELETE, 'Remove an enrollment', { before: inList('list_enrollments'), warn: () => 'The student loses access.' }),
  get('list_payments', '/api/payments', payments, 'Payments', { paged: 'page', rows: 'rows', query: { ...PAGE, status: 'paid, pending, refunded or failed', method: 'card, upi or netbanking', course: 'A course’s id, or bundle:, series:, live: or material: and an id', coupon: 'A coupon code', date: DATE } }),
  change('create_payment', 'POST', '/api/payments', payments.POST, 'Record a payment', { body: schemas.paymentInput, warn: (step) => (step.body?.status === 'paid' ? 'A paid payment gives the student access now.' : null) }),
  change('update_payment', 'PATCH', '/api/payments/:id', payment.PATCH, 'Edit a payment', {
    body: schemas.paymentPatch,
    before: inList('list_payments'),
    warn: (step) =>
      step.body?.status === 'refunded'
        ? 'Removes the student’s access. It doesn’t send the money back: refund it in Razorpay.'
        : step.body?.status === 'paid'
          ? 'Gives the student access now.'
          : step.body?.status
            ? 'Can remove the student’s access.'
            : null,
  }),
  change('delete_payment', 'DELETE', '/api/payments/:id', payment.DELETE, 'Delete a payment record', { before: inList('list_payments'), warn: () => 'It leaves the revenue figures, and the student can lose access.' }),
  get('list_expenses', '/api/expenses', expenses, 'Expenses'),
  get('get_expense_summary', '/api/expenses/summary', expensesSummary, 'Money in and out, month by month'),
  change('create_expense', 'POST', '/api/expenses', expenses.POST, 'Add an expense', { body: schemas.expenseInput, notes: 'amount in rupees; day is YYYY-MM-DD. Use a category other expenses have.' }),
  change('update_expense', 'PATCH', '/api/expenses/:id', expense.PATCH, 'Edit an expense', { body: schemas.expensePatch, before: inList('list_expenses') }),
  change('delete_expense', 'DELETE', '/api/expenses/:id', expense.DELETE, 'Delete an expense', { before: inList('list_expenses'), toBin: true }),
  change('check_provider_bills', 'POST', '/api/expenses/import', expensesImport.POST, 'Check DigitalOcean and Bunny for new bills'),

  // ---- Marketing
  get('list_coupons', '/api/coupons', coupons, 'Coupons', { query: { type: 'campaign, referral or reward' } }),
  change('create_coupon', 'POST', '/api/coupons', coupons.POST, 'Create a coupon', { body: schemas.couponInput, notes: `courseIds can hold course, bundle, test series, live series and study material ids; empty means everything. kind percent or flat (rupees). "Until January 31" means the end of that day. ${TIMES}`, warn: (step) => (step.body?.isActive !== false ? 'Students can use this discount at checkout.' : null) }),
  change('update_coupon', 'PATCH', '/api/coupons/:id', coupon.PATCH, 'Edit a coupon', { body: schemas.couponPatch, before: inList('list_coupons'), notes: TIMES }),
  change('delete_coupon', 'DELETE', '/api/coupons/:id', coupon.DELETE, 'Delete a coupon', { before: inList('list_coupons'), toBin: true }),
  get('list_campaigns', '/api/campaigns', campaigns, 'Marketing campaigns'),
  get('get_campaign', '/api/campaigns/:id', campaign, 'One campaign, day by day'),
  change('create_campaign', 'POST', '/api/campaigns', campaigns.POST, 'Create a campaign', { body: schemas.campaignInput, notes: TIMES, open: (x) => `/admin/campaigns/${x}` }),
  change('update_campaign', 'PATCH', '/api/campaigns/:id', campaign.PATCH, 'Edit a campaign', { body: schemas.campaignPatch, before: byId('get_campaign'), notes: TIMES, open: (x) => `/admin/campaigns/${x}` }),
  change('add_campaign_spend', 'POST', '/api/campaigns/:id/spends', campaignSpends.POST, 'Record what a campaign cost', { body: schemas.campaignSpendInput, before: byId('get_campaign') }),
  change('delete_campaign_spend', 'DELETE', '/api/campaigns/:id/spends/:spendId', campaignSpend.DELETE, 'Delete a campaign’s cost entry', { before: byId('get_campaign') }),
  change('delete_campaign', 'DELETE', '/api/campaigns/:id', campaign.DELETE, 'Delete a campaign', { before: byId('get_campaign'), toBin: true }),
  get('list_follow_ups', '/api/marketing/follow-ups', followUps, 'Unfinished checkouts', { rows: 'followUps', query: { days: 'How many days back (14)' } }),
  change('send_checkout_reminder', 'POST', '/api/marketing/follow-ups/:id/remind', followUpRemind.POST, 'Remind a student about an unfinished checkout', {
    before: async (load, params) => (((await load('list_follow_ups', {}, { days: '365' })) as { followUps: Data[] } | null)?.followUps ?? []).find((f) => f._id === params.id) ?? null,
    warn: (_step, before) => `Sends a message to ${(before?.student as { name?: string } | undefined)?.name || 'the student'} now. It can’t be taken back.`,
  }),
  get('get_messaging_status', '/api/marketing/messages', messages, 'Which channels work and how many students get updates'),
  get('list_sent_messages', '/api/marketing/messages/sent', messagesSent, 'Emails and WhatsApp messages the site sent', { paged: 'page', rows: 'rows', query: { ...PAGE, kind: 'receipt, checkout_reminder, announcement…', channel: 'email or whatsapp', status: 'sent, failed or skipped', course: 'A course’s id', date: DATE } }),
  change('announce_course', 'POST', '/api/marketing/announcements', announcements.POST, 'Announce a course to students', {
    body: schemas.announcementInput,
    before: async () => null,
    warn: async (step) => {
      const to = { role: 'student' as const, marketingOptIn: true, enrollments: { none: { courseId: String(step.body?.courseId), ...activeEnrollment() } } };
      const [everyone, withPhone] = await Promise.all([prisma.user.count({ where: to }), prisma.user.count({ where: { ...to, phone: { not: null } } })]);
      const by = [step.body?.email && `${everyone} by email`, step.body?.whatsapp && `${withPhone} by WhatsApp`].filter(Boolean).join(' and ');
      return `Messages students right away: up to ${by}. It can’t be taken back.`;
    },
  }),
  get('list_email_templates', '/api/message-templates', templates, 'The wording of the emails the site sends', { plain: true }),
  change('update_email_template', 'PUT', '/api/message-templates/:kind', template.PUT, 'Change an email’s wording', {
    body: schemas.templateFields,
    before: async (load, params) => ((await load('list_email_templates')) as { kind: string; label: string; fields: Data }[] | null)?.find((t) => t.kind === params.kind) ?? null,
    current: (t) => t.fields as Data,
    replaces: true,
    notes: 'Only the {{placeholders}} listed for that email work.',
    warn: () => 'Every email of this kind uses the new wording from now on.',
  }),
  change('reset_email_template', 'DELETE', '/api/message-templates/:kind', template.DELETE, 'Put an email’s wording back to the default', {
    before: async (load, params) => ((await load('list_email_templates')) as { kind: string; label: string; fields: Data }[] | null)?.find((t) => t.kind === params.kind) ?? null,
  }),
  get('list_testimonials', '/api/testimonials', testimonials, 'Testimonials', { plain: true }),
  change('create_testimonial', 'POST', '/api/testimonials', testimonials.POST, 'Add a testimonial', { body: schemas.testimonialInput, notes: 'Only a real person’s own words, as the admin gives them: never write one yourself. position is its place from 0; left out, it goes last.', warn: () => 'Shows on the home page. Check these are the person’s own words.' }),
  change('update_testimonial', 'PATCH', '/api/testimonials/:id', testimonial.PATCH, 'Edit a testimonial', { body: schemas.testimonialPatch, before: inList('list_testimonials') }),
  change('delete_testimonial', 'DELETE', '/api/testimonials/:id', testimonial.DELETE, 'Delete a testimonial', { before: inList('list_testimonials'), toBin: true }),
  get('get_about_page', '/api/about-page', aboutPage, 'The About page’s content', { plain: true }),
  change('update_about_page', 'PUT', '/api/about-page', aboutPage.PUT, 'Edit the About page', {
    body: schemas.aboutPageInput,
    before: (load) => load('get_about_page'),
    replaces: true,
    notes: `team and teachers are sent whole. ${IMAGES}`,
    warn: () => 'Shows on the About page at once.',
  }),

  // ---- Running the site
  get('list_tickets', '/api/tickets', tickets, 'Tickets on the board'),
  get('get_ticket', '/api/tickets/:id', ticket, 'One ticket with its comments and history'),
  change('create_ticket', 'POST', '/api/tickets', tickets.POST, 'Raise a ticket', { body: schemas.ticketInput }),
  change('update_ticket', 'PATCH', '/api/tickets/:id', ticket.PATCH, 'Edit a ticket', { body: schemas.ticketPatch, before: byId('get_ticket'), current: (t) => ({ ...((t.ticket as Data) ?? t), assigneeId: id(((t.ticket as Data) ?? t).assignee) }) }),
  change('move_ticket', 'POST', '/api/tickets/:id/move', ticketMoveRoute.POST, 'Move a ticket on the board', { body: schemas.ticketMove, before: byId('get_ticket'), notes: 'index 0 is the top of the column.' }),
  change('comment_on_ticket', 'POST', '/api/tickets/:id/comments', ticketComments.POST, 'Comment on a ticket', { body: schemas.ticketCommentInput, before: byId('get_ticket') }),
  change('delete_ticket', 'DELETE', '/api/tickets/:id', ticket.DELETE, 'Delete a ticket', { before: byId('get_ticket'), toBin: true }),
  get('list_bin', '/api/bin', bin, 'What’s in the Bin'),
  change('restore_from_bin', 'POST', '/api/bin/:id/restore', binRestore.POST, 'Restore something from the Bin', { before: inList('list_bin') }),
  get('list_activity', '/api/activity', activity, 'Who changed what in the panel', { paged: 'pageNo', rows: 'items', query: { range: '24h, 7d, 30d or 365d', search: 'Search words', user: 'One admin’s id', page: 'An admin page’s key', action: 'created, edited, deleted…' } }),
  get('list_logs', '/api/logs', logs, 'Requests the server answered', { paged: 'page', rows: 'items', query: { range: '24h or 7d', level: 'error, warn or info', search: 'Words, or a status code like 500' } }),
  get('get_log_stats', '/api/logs/stats', logStats, 'Requests and errors over time', { query: { range: '24h or 7d' } }),
  get('get_alerts', '/api/system/alerts', systemAlerts, 'What needs attention'),
  get('get_server_health', '/api/system/health', systemHealth, 'The server’s health'),
  get('get_server_billing', '/api/system/billing', systemBilling, 'What the server costs'),
  get('get_uptime', '/api/system/uptime', systemUptime, 'Uptime and incidents'),
  get('get_video_stats', '/api/system/bunny', systemBunny, 'Video views, bandwidth and Bunny’s balance', { query: { range: '7d, 30d or 90d' } }),
];

export const CATALOG = new Map(ACTIONS.map((action) => [action.name, action]));
