import { ApiError } from '@/api/errors';
import { slugify } from '@/shared/lib/slug';
import { listBundles, checkBundle } from '@/server/bundleRoutes';
import { prisma } from '@/server/db';
import { parseBody, route, searchParams } from '@/server/guard';
import { bundleInput } from '@/server/schemas';

// Visitors and students see published bundles whose courses are all on sale
// (?courseId= narrows it to bundles with that course); admins see every bundle.
export const GET = route(async (req, { caller }) => listBundles(caller, searchParams(req).get('courseId')), { public: true });

export const POST = route(
  async (req, { caller }) => {
    const { slug: typed, ...input } = await parseBody(req, bundleInput);
    const slug = typed || slugify(input.title);
    if (!slug) throw new ApiError(400, 'Type a URL for the bundle: lowercase letters, numbers and dashes');
    await checkBundle({ ...input, slug }, null);
    const row = await prisma.bundle.create({ data: { ...input, slug } });
    return (await listBundles(caller, null, row.id))[0];
  },
  { roles: ['admin'] }
);
