import 'server-only';
import { COURSE_PAGES, isContentAdmin } from './permissions';
import { ApiError } from '@/api/errors';
import { bundlePricing, ownedCourses } from './bundles';
import { idList, prisma } from './db';
import type { Caller } from './guard';
import { cachedPublic } from './publicCache';
import { courseInclude, toBundle, toCourses } from './serializers';

const isAdmin = (caller: Caller | null) => isContentAdmin(caller, COURSE_PAGES);

// Bundles as the API returns them, with their courses and, for a student, the
// price with courses they own taken off. The public rows are cached like the
// course list (any admin write clears it). `onlyId` returns just that bundle.
export async function listBundles(caller: Caller | null, courseId: string | null, onlyId?: string) {
  const admin = isAdmin(caller);
  const load = () => prisma.bundle.findMany({ where: admin ? {} : { isPublished: true }, orderBy: { createdAt: 'asc' } });
  let bundles = admin ? await load() : await cachedPublic('bundles', load);
  if (onlyId) bundles = bundles.filter((b) => b.id === onlyId);
  if (courseId) bundles = bundles.filter((b) => idList(b.courseIds).includes(courseId));
  if (!bundles.length) return [];

  const ids = [...new Set(bundles.flatMap((b) => idList(b.courseIds)))];
  const loadCourses = () => prisma.course.findMany({ where: { id: { in: ids } }, include: courseInclude });
  const rows = admin ? await loadCourses() : await cachedPublic(`bundleCourses:${ids.sort().join(',')}`, loadCourses);
  const byId = new Map(rows.map((r) => [r.id, r]));
  const serialized = new Map((await toCourses(rows, caller)).map((c) => [c._id, c]));
  const owned = caller?.role === 'student' ? await ownedCourses(caller.id) : new Set<string>();

  return bundles.flatMap((b) => {
    const courseRows = idList(b.courseIds).map((id) => byId.get(id)).filter((c) => c != null);
    // A bundle with a course that isn't on sale (deleted, a draft, coming soon) isn't shown publicly.
    if (!admin && (courseRows.length !== idList(b.courseIds).length || courseRows.some((c) => !c.isPublished))) return [];
    const pricing = bundlePricing(b.price, courseRows, owned);
    return [toBundle(b, courseRows.map((c) => serialized.get(c.id)!), pricing.separatePrice, pricing)];
  });
}

// A published bundle needs two or more courses, all published; its URL must be free.
export async function checkBundle(bundle: { slug: string; courseIds: string[]; isPublished: boolean }, id: string | null) {
  const clash = await prisma.bundle.findUnique({ where: { slug: bundle.slug }, select: { id: true } });
  if (clash && clash.id !== id) throw new ApiError(409, `Another bundle already uses the URL ${bundle.slug}`);
  if (new Set(bundle.courseIds).size !== bundle.courseIds.length) throw new ApiError(400, 'A course is in the bundle twice');
  if (!bundle.isPublished) return;
  if (bundle.courseIds.length < 2) throw new ApiError(400, 'A bundle needs at least two courses before it can be published');
  const listed = await prisma.course.count({ where: { id: { in: bundle.courseIds }, isPublished: true } });
  if (listed !== bundle.courseIds.length) throw new ApiError(400, 'Publish every course in the bundle first (drafts and coming-soon courses can’t be sold)');
}
