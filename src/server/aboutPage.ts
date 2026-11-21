import 'server-only';
import type { AboutPageContent, CardLinks, TeamMember } from '@/features/legal/types';
import { prisma } from '@/server/db';
import { avatarOf } from '@/server/serializers';

export const ABOUT_ID = 'about';

// What the page says until an admin first saves it (the wording the page had before it was editable).
const DEFAULTS = {
  heading: 'About catolearning',
  intro: 'A prep platform for India’s competitive exams, such as UGC NET, Kerala SET and PSC, with video courses and mock tests built around each exam’s syllabus.',
  story:
    '<p>Every course is taught by experienced educators and organized chapter by chapter, so you always know what to study next. Buy a course once and watch it at your own pace, on any device, with your progress saved as you go.</p><p>Mock tests follow the real exam’s screen and timing, with your score, rank and every answer explained.</p>',
  teamHeading: 'The team behind the platform',
};

type Obj = Record<string, unknown>;
const objects = (value: unknown): Obj[] => (Array.isArray(value) ? value.filter((v): v is Obj => Boolean(v) && typeof v === 'object') : []);
const links = (value: unknown): CardLinks => (Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string' && v.startsWith('https://')) : []);

const asTeam = (value: unknown): TeamMember[] =>
  objects(value).map((m) => ({
    id: String(m.id ?? ''),
    name: String(m.name ?? ''),
    role: String(m.role ?? ''),
    imageUrl: String(m.imageUrl ?? ''),
    bio: String(m.bio ?? ''),
    links: links(m.links),
    since: String(m.since ?? ''),
  }));

// The page as stored (or the built-in wording), with the picked teachers' profiles looked up.
export async function loadAboutPage(): Promise<AboutPageContent> {
  const row = await prisma.aboutPage.findUnique({ where: { id: ABOUT_ID } });
  const picks = objects(row?.teachers).map((t) => ({ educatorId: String(t.educatorId ?? ''), links: links(t.links), since: String(t.since ?? '') }));
  const found = picks.length ? await prisma.educator.findMany({ where: { id: { in: picks.map((p) => p.educatorId) } } }) : [];
  const byId = new Map(found.map((e) => [e.id, e]));
  return {
    heading: row?.heading || DEFAULTS.heading,
    intro: row ? row.intro : DEFAULTS.intro,
    story: row ? row.story : DEFAULTS.story,
    mission: row?.mission ?? '',
    founderName: row?.founderName ?? '',
    founderTitle: row?.founderTitle ?? '',
    founderImage: row?.founderImage ?? '',
    founderMessage: row?.founderMessage ?? '',
    founderLinks: links(row?.founderLinks),
    // An educator deleted since is left out.
    teachers: picks.flatMap(({ educatorId, links, since }) => {
      const e = byId.get(educatorId);
      return e ? [{ _id: e.id, name: e.name, imageUrl: avatarOf(e.image), bio: e.bio ?? '', links, since }] : [];
    }),
    teamHeading: row?.teamHeading || DEFAULTS.teamHeading,
    team: asTeam(row?.team),
    updatedAt: row?.updatedAt.toISOString() ?? null,
  };
}
