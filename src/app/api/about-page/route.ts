import { ABOUT_ID, loadAboutPage } from '@/server/aboutPage';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { cachedPublic } from '@/server/publicCache';
import { aboutPageInput } from '@/server/schemas';

// The About page's content: visitors read it from the public cache, admins fresh (to edit it).
export const GET = route(async (_req, { caller }) => (caller?.role === 'admin' ? loadAboutPage() : cachedPublic('about-page', loadAboutPage)), { public: true });

// Saving clears the public cache (route() does for admin writes), so /about shows it at once.
export const PUT = route(
  async (req) => {
    const input = await parseBody(req, aboutPageInput);
    await prisma.aboutPage.upsert({ where: { id: ABOUT_ID }, create: { id: ABOUT_ID, ...input }, update: input });
    return loadAboutPage();
  },
  { roles: ['admin'] },
);
