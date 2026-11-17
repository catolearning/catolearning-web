import 'server-only';

// Who has a course open in their educator-panel editor right now, so co-educators know not to edit it at
// the same time. In memory, like the admin panel's presence (src/server/presence.ts): the one server
// process. An editor checks in every 20s while open; one silent for 45s has left.
const GONE_MS = 45_000;
const editing = new Map<string, Map<string, { name: string; at: number }>>();

/** Notes this educator in the course's editor, and returns the others there now. */
export function checkIn(courseId: string, educator: { id: string; name: string }, now = Date.now()) {
  const here = editing.get(courseId) ?? new Map<string, { name: string; at: number }>();
  here.set(educator.id, { name: educator.name, at: now });
  for (const [id, seen] of here) if (now - seen.at > GONE_MS) here.delete(id);
  editing.set(courseId, here);
  return [...here.entries()].filter(([id]) => id !== educator.id).map(([id, seen]) => ({ _id: id, name: seen.name }));
}

