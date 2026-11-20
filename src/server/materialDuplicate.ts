import 'server-only';
import { randomBytes } from 'node:crypto';
import type { Prisma } from '@/generated/prisma/client';
import { slugify } from '@/shared/lib/slug';
import { idList, prisma } from './db';
import { nextPosition } from './listOrder';
import { materialContentOf } from './serializers';

// "Duplicate" a study material: a new draft with the same description, thumbnail, exam, price and
// modules of PDFs, to change freely. The PDFs are the same File Library files (nothing is copied on
// Bunny Storage), so renaming a PDF renames it in both. Payments and buyers stay with the original;
// the copy goes to the same courses' students only when the admin asks.

const key = (prefix: string) => `${prefix}_${Date.now().toString(36)}${randomBytes(3).toString('hex')}`;

/** `base`, or `base-2`, `base-3`… whichever no other study material uses. */
async function freeSlug(base: string) {
  const root = base || 'study-material';
  for (let n = 1; ; n++) {
    const candidate = n === 1 ? root : `${root}-${n}`;
    if (!(await prisma.studyMaterial.findUnique({ where: { slug: candidate }, select: { id: true } }))) return candidate;
  }
}

/** The titles of the courses whose students get it, for the Duplicate window. */
export async function materialCourses(materialId: string) {
  const material = await prisma.studyMaterial.findUniqueOrThrow({ where: { id: materialId }, select: { title: true, courseIds: true } });
  const ids = idList(material.courseIds);
  const courses = ids.length ? await prisma.course.findMany({ where: { id: { in: ids } }, select: { id: true, courseTitle: true } }) : [];
  return { title: material.title, courses: courses.map((c) => c.courseTitle) };
}

/** Makes the draft copy and returns its id. */
export async function duplicateStudyMaterial(sourceId: string, { title, includeCourses }: { title: string; includeCourses: boolean }) {
  const source = await prisma.studyMaterial.findUniqueOrThrow({ where: { id: sourceId } });
  // Saved in today's modules → submodules shape, with fresh ids, even if the original is still in the old one.
  const content = materialContentOf(source.content).map((mod) => ({
    ...mod,
    moduleId: key('module'),
    submodules: mod.submodules.map((sub) => ({ ...sub, submoduleId: key('submodule') })),
  }));
  const copy = await prisma.studyMaterial.create({
    data: {
      title,
      slug: await freeSlug(slugify(title)),
      description: source.description,
      exam: source.exam,
      thumbnail: source.thumbnail,
      price: source.price,
      discount: source.discount,
      content: content as unknown as Prisma.InputJsonValue,
      courseIds: (includeCourses ? idList(source.courseIds) : []) as Prisma.InputJsonValue,
      isPublished: false,
      // Last in the list, like any new study material.
      position: await nextPosition('studyMaterial'),
    },
  });
  return copy.id;
}
