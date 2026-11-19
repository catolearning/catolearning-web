import type { MetadataRoute } from 'next';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
const STATIC_PAGES = ['', '/course-list', '/mock-tests', '/study-materials', '/about', '/contact', '/privacy', '/terms', '/refund-policy'];

// Built per request (courses cached for an hour): published courses come from our own
// public API, which isn't running yet at build time.
export const dynamic = 'force-dynamic';

async function listedCourseSlugs(): Promise<string[]> {
  const port = process.env.PORT || 3000;
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/courses?published=true`, { next: { revalidate: 3600 } });
    if (!res.ok) return [];
    const courses: { slug: string }[] = await res.json();
    return courses.map((course) => course.slug).filter(Boolean);
  } catch {
    return [];
  }
}

async function mockTestSlugs(): Promise<string[]> {
  const port = process.env.PORT || 3000;
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/mock-tests`, { next: { revalidate: 3600 } });
    if (!res.ok) return [];
    const tests: { slug: string }[] = await res.json();
    return tests.map((test) => test.slug).filter(Boolean);
  } catch {
    return [];
  }
}

async function bundleSlugs(): Promise<string[]> {
  const port = process.env.PORT || 3000;
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/bundles`, { next: { revalidate: 3600 } });
    if (!res.ok) return [];
    const bundles: { slug: string }[] = await res.json();
    return bundles.map((bundle) => bundle.slug).filter(Boolean);
  } catch {
    return [];
  }
}

// The test series pages are what sells the tests, so they rank above single tests. (Also reads the
// live series and study materials lists, which have the same shape.)
async function testSeriesSlugs(path = 'test-series'): Promise<string[]> {
  const port = process.env.PORT || 3000;
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/${path}`, { next: { revalidate: 3600 } });
    if (!res.ok) return [];
    const series: { slug: string }[] = await res.json();
    return series.map((s) => s.slug).filter(Boolean);
  } catch {
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [courseSlugs, testSlugs, bundles, series, liveSeries, materials] = await Promise.all([
    listedCourseSlugs(),
    mockTestSlugs(),
    bundleSlugs(),
    testSeriesSlugs(),
    testSeriesSlugs('live-series'),
    testSeriesSlugs('study-materials'),
  ]);
  return [
    ...STATIC_PAGES.map((path) => ({ url: `${SITE_URL}${path}`, changeFrequency: 'weekly' as const, priority: path ? 0.5 : 1 })),
    ...courseSlugs.map((slug) => ({ url: `${SITE_URL}/course/${slug}`, changeFrequency: 'weekly' as const, priority: 0.8 })),
    ...bundles.map((slug) => ({ url: `${SITE_URL}/bundles/${slug}`, changeFrequency: 'weekly' as const, priority: 0.8 })),
    ...series.map((slug) => ({ url: `${SITE_URL}/mock-tests/series/${slug}`, changeFrequency: 'weekly' as const, priority: 0.8 })),
    ...liveSeries.map((slug) => ({ url: `${SITE_URL}/mock-tests/live-series/${slug}`, changeFrequency: 'weekly' as const, priority: 0.8 })),
    ...materials.map((slug) => ({ url: `${SITE_URL}/study-materials/${slug}`, changeFrequency: 'weekly' as const, priority: 0.8 })),
    ...testSlugs.map((slug) => ({ url: `${SITE_URL}/mock-tests/${slug}`, changeFrequency: 'weekly' as const, priority: 0.6 })),
  ];
}
