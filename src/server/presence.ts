import 'server-only';
import { prisma } from './db';

// Who's in the admin panel right now, and on which page. Each open panel tab reports in every
// HEARTBEAT seconds (GET /api/presence) while it's in view; a tab that hasn't for STALE_MS has left.
// Kept in memory: the site is one server process, and nothing here needs to survive a restart.

const STALE_MS = 45_000;
const NAME_TTL_MS = 10 * 60 * 1000;

interface Beat {
  userId: string;
  tabId: string;
  path: string;
  /** Typed into a form on the page in the last minute or so. */
  editing: boolean;
  at: number;
}

const beats = new Map<string, Beat>();
const people = new Map<string, { name: string; image: string | null; at: number }>();

async function personOf(userId: string) {
  const known = people.get(userId);
  if (known && Date.now() - known.at < NAME_TTL_MS) return known;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true, email: true, image: true } });
  const person = { name: user?.name || user?.email || 'An admin', image: user?.image ?? null, at: Date.now() };
  people.set(userId, person);
  return person;
}

/** Notes one tab's heartbeat and answers with everyone in the panel now (one entry per person, their latest tab). */
export async function heartbeat(beat: Omit<Beat, 'at'>) {
  const now = Date.now();
  beats.set(beat.tabId, { ...beat, path: beat.path.slice(0, 300), at: now });
  for (const [tab, b] of beats) if (now - b.at > STALE_MS) beats.delete(tab);

  const latest = new Map<string, Beat & { tabs: number }>();
  for (const b of beats.values()) {
    const seen = latest.get(b.userId);
    // A person editing in one tab shows as editing; otherwise their most recent tab.
    if (!seen || (b.editing && !seen.editing) || (b.editing === seen.editing && b.at > seen.at)) latest.set(b.userId, { ...b, tabs: (seen?.tabs ?? 0) + 1 });
    else seen.tabs += 1;
  }
  return Promise.all(
    [...latest.values()].map(async (b) => {
      const person = await personOf(b.userId);
      return { userId: b.userId, name: person.name, image: person.image, path: b.path, editing: b.editing, seenAt: new Date(b.at).toISOString(), isYou: b.userId === beat.userId };
    })
  );
}

/** A tab closed or signed out: it leaves at once rather than after STALE_MS. */
export function leave(tabId: string) {
  beats.delete(tabId);
}
