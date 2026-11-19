import 'server-only';
import { ApiError } from '@/api/errors';
import type { StudyMaterial as MaterialRow } from '@/generated/prisma/client';
import { idList, prisma } from './db';
import type { Caller } from './guard';
import { LIST_ORDER } from './listOrder';
import { isContentAdmin, MATERIAL_PAGES } from './permissions';
import { cachedPublic } from './publicCache';
import { materialContentOf, toStudyMaterial } from './serializers';
import { activeEnrollment } from './validity';

// Study materials: PDF notes sold as a product of their own, like a test series. Nothing about access
// is stored: a student may read a material's PDF when they paid for it, are enrolled in one of its
// courses (bundles enroll too), or it's a free preview. Refunds and course changes apply at once.

/** Published rows, cached like the course list (any admin write clears it). Also used for access. */
export const publishedMaterials = () => cachedPublic('studyMaterials', () => prisma.studyMaterial.findMany({ where: { isPublished: true }, orderBy: LIST_ORDER }));

const itemsIn = (content: unknown) => materialContentOf(content as never).flatMap((m) => m.submodules.flatMap((s) => s.items));
export const materialDocumentIds = (row: { content: unknown }) => itemsIn(row.content).map((i) => i.documentId);
export const materialCourseIds = (row: { courseIds: unknown }) => idList(row.courseIds as never);

const filesFor = async (ids: string[]) => {
  const rows = await prisma.libraryFile.findMany({ where: { id: { in: [...new Set(ids)] } }, select: { id: true, title: true, sizeBytes: true } });
  return new Map(rows.map((f) => [f.id, { title: f.title, sizeBytes: f.sizeBytes }]));
};

// Study materials as the API returns them. The public sees published ones; `onlyId` returns just that one.
export async function listStudyMaterials(caller: Caller | null, onlyId?: string) {
  const admin = isContentAdmin(caller, MATERIAL_PAGES);
  let rows = admin ? await prisma.studyMaterial.findMany({ orderBy: LIST_ORDER }) : await publishedMaterials();
  if (onlyId) rows = rows.filter((m) => m.id === onlyId);
  if (!rows.length) return [];
  const ids = [...new Set(rows.flatMap(materialDocumentIds))].sort();
  const files = admin ? await filesFor(ids) : await cachedPublic(`materialFiles:${ids.join(',')}`, () => filesFor(ids));
  return rows.map((m) => toStudyMaterial(m, files, admin));
}

/** The ids of courses that still exist, once each. */
export const existingCourseIds = async (ids: string[]) =>
  (await prisma.course.findMany({ where: { id: { in: [...new Set(ids)] } }, select: { id: true } })).map((c) => c.id);

// Its URL must be free, its PDFs must exist (and be approved), each once per submodule, and a
// published one needs a PDF in it.
export async function checkStudyMaterial(material: { slug: string; content: unknown; isPublished: boolean }, id: string | null) {
  const clash = await prisma.studyMaterial.findUnique({ where: { slug: material.slug }, select: { id: true } });
  if (clash && clash.id !== id) throw new ApiError(409, `Another study material already uses the URL ${material.slug}`);
  const content = materialContentOf(material.content as never);
  for (const sub of content.flatMap((m) => m.submodules)) {
    if (new Set(sub.items.map((i) => i.documentId)).size !== sub.items.length) throw new ApiError(400, `A PDF is in “${sub.title}” twice`);
  }
  const ids = [...new Set(materialDocumentIds(material))];
  const files = await prisma.libraryFile.findMany({ where: { id: { in: ids } }, select: { id: true, approval: true } });
  if (files.length !== ids.length) throw new ApiError(400, 'A PDF in the study material is no longer in the File Library');
  if (files.some((f) => f.approval !== 'approved')) throw new ApiError(400, 'A PDF in the study material is waiting for approval or was rejected');
  if (material.isPublished && !ids.length) throw new ApiError(400, 'Add a PDF before publishing the study material');
}

/** Which of these study materials the student has: a paid payment for it, or one of its courses. */
export async function ownedMaterialIds(studentId: string, materials: Pick<MaterialRow, 'id' | 'courseIds'>[]) {
  if (!materials.length) return new Set<string>();
  const courseIds = [...new Set(materials.flatMap(materialCourseIds))];
  const [paid, enrolled] = await Promise.all([
    prisma.payment.findMany({ where: { studentId, status: 'paid', studyMaterialId: { in: materials.map((m) => m.id) } }, select: { studyMaterialId: true } }),
    courseIds.length ? prisma.enrollment.findMany({ where: { studentId, courseId: { in: courseIds }, ...activeEnrollment() }, select: { courseId: true } }) : [],
  ]);
  const courses = new Set(enrolled.map((e) => e.courseId));
  const owned = new Set(paid.map((p) => p.studyMaterialId!));
  for (const m of materials) if (materialCourseIds(m).some((id) => courses.has(id))) owned.add(m.id);
  return owned;
}

/** The published study materials the student has, for the pages (My Enrollments, the material's page). */
export const materialsOwnedBy = async (studentId: string) => [...(await ownedMaterialIds(studentId, await publishedMaterials()))];

/**
 * Whether the caller may read this PDF of this study material: material staff always (drafts too);
 * anyone signed in for a free preview of a published one; otherwise its owners.
 */
export async function assertCanReadMaterialDocument(caller: Caller | null, materialId: string, documentId: string) {
  const admin = isContentAdmin(caller, MATERIAL_PAGES);
  const material = admin ? await prisma.studyMaterial.findUnique({ where: { id: materialId } }) : (await publishedMaterials()).find((m) => m.id === materialId);
  const item = material && itemsIn(material.content).find((i) => i.documentId === documentId);
  if (!material || !item) throw new ApiError(404, 'Not found');
  if (admin) return;
  if (!caller) throw new ApiError(401, 'Sign in to read this');
  if (item.isPreviewFree) return;
  if (!(await ownedMaterialIds(caller.id, [material])).size) throw new ApiError(403, 'Get this study material to read its PDFs');
}

/** The study materials using a File Library PDF, by title (a PDF in one can't be deleted). */
export async function materialsUsingFile(documentId: string) {
  const rows = await prisma.studyMaterial.findMany({ select: { title: true, content: true } });
  return rows.filter((m) => materialDocumentIds(m).includes(documentId)).map((m) => m.title);
}
