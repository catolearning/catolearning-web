// "UGC NET/JRF ECONOMICS" → "ugc-net-jrf-economics", for readable course URLs.
// Accents are folded to plain letters; anything else that isn't a-z or 0-9
// becomes one hyphen. Text with no such letters (Malayalam, say) gives ''.
export const SLUG_MAX = 80;

export const slugify = (text: string) =>
  text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, SLUG_MAX)
    .replace(/^-+|-+$/g, '');
