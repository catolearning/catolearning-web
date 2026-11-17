// "Dr. Arjun Rao" → "Arjun": the name to greet someone by, without a title in front.
const TITLES = /^(dr|prof|professor|mr|mrs|ms|miss|shri|sri|smt|adv)\.?$/i;

export function firstName(name: string | null | undefined): string {
  const words = (name ?? '').trim().split(/\s+/).filter(Boolean);
  while (words.length > 1 && TITLES.test(words[0])) words.shift();
  return words[0] ?? '';
}
