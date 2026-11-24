import type { MetadataRoute } from 'next';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
const STATIC_PAGES = ['', '/course-list', '/mock-tests', '/study-materials', '/about', '/testimonials', '/contact', '/privacy', '/terms', '/refund-policy'];

// Built per request (lists cached for an hour): what's on sale comes from our own
// public API, which isn't running yet at build time.
export const dynamic = 'force-dynamic';

interface Listed {
  slug: string;
  /** Its last save, given to search engines as lastmod so they re-crawl what changed first. */
  updatedAt?: string;
}

// One public list (courses, mock tests, bundles, test series, live series, study materials); empty if it fails.
async function listed(path: string): Promise<Listed[]> {
  const port = process.env.PORT || 3000;
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/${path}`, { next: { revalidate: 3600 } });
    if (!res.ok) return [];
    const rows: Listed[] = await res.json();
    return rows.filter((row) => row.slug);
  } catch {
    return [];
  }
}

const entries = (rows: Listed[], prefix: string, priority: number): MetadataRoute.Sitemap =>
  rows.map((row) => ({
    url: `${SITE_URL}${prefix}/${row.slug}`,
    ...(row.updatedAt && { lastModified: row.updatedAt }),
    changeFrequency: 'weekly' as const,
    priority,
  }));

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [courses, tests, bundles, series, liveSeries, materials] = await Promise.all([
    listed('courses?published=true'),
    listed('mock-tests'),
    listed('bundles'),
    listed('test-series'),
    listed('live-series'),
    listed('study-materials'),
  ]);
  return [
    ...STATIC_PAGES.map((path) => ({ url: `${SITE_URL}${path}`, changeFrequency: 'weekly' as const, priority: path ? 0.5 : 1 })),
    ...entries(courses, '/course', 0.8),
    ...entries(bundles, '/bundles', 0.8),
    // The test series pages are what sells the tests, so they rank above single tests.
    ...entries(series, '/mock-tests/series', 0.8),
    ...entries(liveSeries, '/mock-tests/live-series', 0.8),
    ...entries(materials, '/study-materials', 0.8),
    ...entries(tests, '/mock-tests', 0.6),
  ];
}
