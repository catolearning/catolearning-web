import type { MetadataRoute } from 'next';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
const STATIC_PAGES = ['', '/course-list', '/about', '/contact', '/privacy', '/terms', '/refund-policy'];

// Built per request (courses cached for an hour): published courses come from our own
// public API, which isn't running yet at build time.
export const dynamic = 'force-dynamic';

async function publishedCourseIds(): Promise<string[]> {
  const port = process.env.PORT || 3000;
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/courses?published=true`, { next: { revalidate: 3600 } });
    if (!res.ok) return [];
    const courses: { _id: string }[] = await res.json();
    return courses.map((course) => course._id);
  } catch {
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const courseIds = await publishedCourseIds();
  return [
    ...STATIC_PAGES.map((path) => ({ url: `${SITE_URL}${path}`, changeFrequency: 'weekly' as const, priority: path ? 0.5 : 1 })),
    ...courseIds.map((id) => ({ url: `${SITE_URL}/course/${id}`, changeFrequency: 'weekly' as const, priority: 0.8 })),
  ];
}
