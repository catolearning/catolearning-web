import type { MetadataRoute } from 'next';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

// The admin and educator panels, the API and signed-in student pages have nothing to index.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/educator', '/api/', '/checkout/', '/player/', '/my-enrollments', '/test/', '/test-results/', '/read/'] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
