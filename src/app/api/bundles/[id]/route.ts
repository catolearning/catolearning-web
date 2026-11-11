import { binBundle } from '@/server/bin';
import { checkBundle, listBundles } from '@/server/bundleRoutes';
import { idList, prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { bundlePatch } from '@/server/schemas';

type Params = { id: string };

// By id or slug, for the bundle page (/bundles/<slug>) and checkout. Null when
// there's no such bundle, or it isn't on sale (the frontend shows its 404).
export const GET = route<Params>(
  async (_req, { params, caller }) => {
    const row = await prisma.bundle.findFirst({ where: { OR: [{ id: params.id }, { slug: decodeURIComponent(params.id) }] }, select: { id: true } });
    return (row && (await listBundles(caller, null, row.id))[0]) ?? null;
  },
  { public: true }
);

export const PATCH = route<Params>(
  async (req, { params, caller }) => {
    const input = await parseBody(req, bundlePatch);
    const current = await prisma.bundle.findUniqueOrThrow({ where: { id: params.id } });
    await checkBundle(
      {
        slug: input.slug ?? current.slug,
        courseIds: input.courseIds ?? idList(current.courseIds),
        isPublished: input.isPublished ?? current.isPublished,
      },
      params.id
    );
    await prisma.bundle.update({ where: { id: params.id }, data: input });
    return (await listBundles(caller, null, params.id))[0];
  },
  { roles: ['admin'] }
);

// Payments keep their record and the courses they gave; only the link to the bundle goes.
export const DELETE = route<Params>(async (_req, { params, caller }) => binBundle(params.id, caller), { roles: ['admin'] });
