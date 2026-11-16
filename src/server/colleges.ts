import 'server-only';
import { prisma } from './db';

// Colleges group students in the admin panel. Each has a join code; its link (/join/<code>) puts a
// signed-in student in that college. Nothing else follows from it: no access, no prices.

// Words that say nothing about which college it is.
const FILLER = new Set(['OF', 'THE', 'AND', 'FOR', 'COLLEGE', 'INSTITUTE', 'UNIVERSITY', 'SCHOOL']);

/** A short, unused code from the college's name: its initials and a few digits ("SBC" + "482"). */
export async function makeCollegeCode(name: string) {
  const words = name
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  const meaningful = words.filter((w) => !FILLER.has(w));
  let stem = (meaningful.length ? meaningful : words).map((w) => w[0]).join('').slice(0, 6);
  if (stem.length < 2) stem = (words[0] ?? 'COL').slice(0, 4);
  for (let i = 0; i < 20; i++) {
    const code = `${stem}${Math.floor(100 + Math.random() * 900)}`;
    if (!(await prisma.college.findUnique({ where: { code }, select: { id: true } }))) return code;
  }
  return `${stem}${Date.now().toString(36).toUpperCase()}`;
}
