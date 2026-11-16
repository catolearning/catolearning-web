import type { AboutPageContent } from '@/features/legal/types';

// The About page's content for the server-rendered /about, from the site's own API (its public cache
// makes this about free). Null if the API can't be reached; the page then shows its fallback.
export async function fetchAboutPage(): Promise<AboutPageContent | null> {
  const port = process.env.PORT || 3000;
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/about-page`, { cache: 'no-store' });
    return res.ok ? ((await res.json()) as AboutPageContent) : null;
  } catch {
    return null;
  }
}
