import { ApiError } from '@/api/errors';
import { slugify } from '@/shared/lib/slug';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { nextPosition } from '@/server/listOrder';
import { studyMaterialInput } from '@/server/schemas';
import { checkStudyMaterial, existingCourseIds, listStudyMaterials } from '@/server/studyMaterials';

// Visitors and students see published study materials; admins see every one.
export const GET = route(async (_req, { caller }) => listStudyMaterials(caller), { public: true });

export const POST = route(
  async (req, { caller }) => {
    const { slug: typed, ...input } = await parseBody(req, studyMaterialInput);
    const slug = typed || slugify(input.title);
    if (!slug) throw new ApiError(400, 'Type a URL for the study material: lowercase letters, numbers and dashes');
    await checkStudyMaterial({ ...input, slug }, null);
    const row = await prisma.studyMaterial.create({
      data: { ...input, slug, position: await nextPosition('studyMaterial'), courseIds: await existingCourseIds(input.courseIds) },
    });
    return (await listStudyMaterials(caller, row.id))[0];
  },
  { roles: ['admin'] }
);
