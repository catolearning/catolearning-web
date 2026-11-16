// People pasted into "Add students": one per line, as an email alone, "Name, email" or columns
// copied from a spreadsheet (name and email in any order). Lines without an email are counted, not guessed.
const EMAIL = /[^\s,;<>"'()]+@[^\s,;<>"'()]+\.[a-z]{2,}/i;

export interface PastedPeople {
  people: { name: string; email: string }[];
  /** Non-empty lines with no email in them. */
  unreadable: string[];
}

export function parsePastedPeople(text: string): PastedPeople {
  const seen = new Map<string, string>();
  const unreadable: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const match = line.match(EMAIL);
    if (!match) {
      unreadable.push(line);
      continue;
    }
    const email = match[0].toLowerCase();
    const name = line
      .replace(match[0], ' ')
      .replace(/[<>"]/g, ' ')
      .split(/[\t,;]+/)
      .map((part) => part.trim())
      .filter(Boolean)[0] ?? '';
    if (!seen.has(email) || (!seen.get(email) && name)) seen.set(email, name);
  }
  return { people: [...seen].map(([email, name]) => ({ email, name })), unreadable };
}
