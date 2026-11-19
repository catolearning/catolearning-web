import { binStudyMaterial } from '@/server/bin';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { studyMaterialPatch } from '@/server/schemas';
import { checkStudyMaterial, existingCourseIds, listStudyMaterials } from '@/server/studyMaterials';

type Params = { id: string };

// By id or slug, for its page (/study-materials/<slug>), the reader and checkout. Null when there's
// no such study material or it isn't published (the frontend shows its 404).
export const GET = route<Params>(
  async (_req, { params, caller }) => {
    const row = await prisma.studyMaterial.findFirst({ where: { OR: [{ id: params.id }, { slug: decodeURIComponent(params.id) }] }, select: { id: true } });
    return (row && (await listStudyMaterials(caller, row.id))[0]) ?? null;
  },
  { public: true }
);

export const PATCH = route<Params>(
  async (req, { params, caller }) => {
    const input = await parseBody(req, studyMaterialPatch);
    const current = await prisma.studyMaterial.findUniqueOrThrow({ where: { id: params.id } });
    await checkStudyMaterial(
      { slug: input.slug ?? current.slug, content: input.content ?? current.content, isPublished: input.isPublished ?? current.isPublished },
      params.id
    );
    if (input.courseIds) input.courseIds = await existingCourseIds(input.courseIds);
    await prisma.studyMaterial.update({ where: { id: params.id }, data: input });
    return (await listStudyMaterials(caller, params.id))[0];
  },
  { roles: ['admin'] }
);

// To the Bin; its payments keep their record and link back on restore.
export const DELETE = route<Params>(async (_req, { params, caller }) => binStudyMaterial(params.id, caller), { roles: ['admin'] });
