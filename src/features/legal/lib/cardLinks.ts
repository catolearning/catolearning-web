// What a card link is called on the page, from its site: "LinkedIn", "GitHub"… or the bare host.
const SITES: [RegExp, string][] = [
  [/(^|\.)linkedin\.com$/, 'LinkedIn'],
  [/(^|\.)github\.com$/, 'GitHub'],
  [/(^|\.)instagram\.com$/, 'Instagram'],
  [/(^|\.)(youtube\.com|youtu\.be)$/, 'YouTube'],
  [/(^|\.)facebook\.com$/, 'Facebook'],
  [/(^|\.)(x|twitter)\.com$/, 'X'],
  [/(^|\.)(t\.me|telegram\.me)$/, 'Telegram'],
  [/(^|\.)(wa\.me|whatsapp\.com)$/, 'WhatsApp'],
  [/(^|\.)scholar\.google\.com$/, 'Google Scholar'],
  [/(^|\.)researchgate\.net$/, 'ResearchGate'],
];

export function siteOf(url: string): { label: string; host: string } {
  try {
    const host = new URL(url).hostname.replace(/^www\./, '');
    return { label: SITES.find(([re]) => re.test(host))?.[1] ?? host, host };
  } catch {
    return { label: 'Link', host: '' };
  }
}

// A card's anchor on /about, from a name: "Dr. Meera Iyer" → "meera-iyer" (titles dropped), unique
// within the page (a second "Anu Mathew" gets "-2").
export function anchorMaker() {
  const used = new Set<string>();
  return (prefix: string, name: string) => {
    const base =
      `${prefix}-` +
      (name
        .toLowerCase()
        .replace(/\b(dr|prof|mr|mrs|ms)\.?\s+/g, '')
        .normalize('NFKD')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'person');
    let id = base;
    for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
    used.add(id);
    return id;
  };
}
