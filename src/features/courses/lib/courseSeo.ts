// What search engines see for a course page: its own title, description and
// canonical address, plus schema.org Course data (Google's course rich results).
// Built on the server before the page's client code loads, so the course comes
// from our own public API, the same way the sitemap reads it.
import type { Metadata } from 'next';
import type { Bundle, Course } from '@/features/courses/types';
import { calculateRating, discountedPrice } from './courseStats';
import { educatorsOf, namesOf } from '@/features/courses/lib/educators';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
const DESCRIPTION_LENGTH = 155;

/** A published or coming-soon course by slug or id, or null (drafts and unknown ones look the same to the public API). */
export async function fetchPublicCourse(idOrSlug: string): Promise<Course | null> {
  const port = process.env.PORT || 3000;
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/courses/${encodeURIComponent(idOrSlug)}`, { next: { revalidate: 300 } });
    if (!res.ok) return null;
    return (await res.json()) as Course | null;
  } catch {
    return null;
  }
}

// Course descriptions are HTML; a meta description is plain text cut at a word.
function plainText(html: string, max = DESCRIPTION_LENGTH) {
  const text = html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length <= max ? text : `${text.slice(0, text.lastIndexOf(' ', max - 1)).replace(/[,;:.\s]+$/, '')}…`;
}

const minutes = (course: Course) =>
  course.courseContent.reduce(
    (t, m) => t + m.moduleContent.reduce((s, sub) => s + sub.submoduleContent.reduce((l, x) => l + x.lessonDuration, 0), 0),
    0,
  );

const absolute = (path: string) => new URL(path, SITE_URL).toString();

const describe = (course: Course) =>
  plainText(course.courseDescription) ||
  `${course.courseTitle}${course.educator ? ` with ${namesOf(educatorsOf(course))}` : ''}: an online course on catolearning.`;

export function courseMetadata(course: Course | null): Metadata {
  if (!course) return { title: 'Course not found', robots: { index: false } };
  const description = describe(course);
  const url = `/course/${course.slug}`;
  const image = { url: course.courseThumbnail, alt: course.courseTitle };
  return {
    title: course.courseTitle,
    description,
    alternates: { canonical: url },
    openGraph: { type: 'website', siteName: 'catolearning', locale: 'en_IN', url, title: course.courseTitle, description, images: [image] },
    twitter: { card: 'summary_large_image', title: course.courseTitle, description, images: [image.url] },
  };
}

/** schema.org Course, with only what the course really has (no rating until someone rates it). */
export function courseJsonLd(course: Course) {
  const total = minutes(course);
  const ratingCount = course.courseRatings?.length ?? 0;
  return {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name: course.courseTitle,
    description: describe(course),
    url: absolute(`/course/${course.slug}`),
    image: absolute(course.courseThumbnail),
    inLanguage: 'en',
    provider: { '@type': 'Organization', name: 'catolearning', sameAs: SITE_URL },
    offers: [
      {
        '@type': 'Offer',
        category: discountedPrice(course) > 0 ? 'Paid' : 'Free',
        price: Math.round(discountedPrice(course) * 100) / 100,
        priceCurrency: 'INR',
        availability: course.isComingSoon ? 'https://schema.org/PreOrder' : 'https://schema.org/InStock',
        url: absolute(`/course/${course.slug}`),
      },
    ],
    hasCourseInstance: [
      {
        '@type': 'CourseInstance',
        courseMode: 'Online',
        ...(total > 0 && { courseWorkload: `PT${Math.floor(total / 60)}H${total % 60}M` }),
        ...(course.educator && { instructor: educatorsOf(course).map((e) => ({ '@type': 'Person', name: e.name })) }),
      },
    ],
    ...(ratingCount > 0 && {
      aggregateRating: { '@type': 'AggregateRating', ratingValue: calculateRating(course), ratingCount, bestRating: 5, worstRating: 1 },
    }),
  };
}

/** JSON-LD for a <script type="application/ld+json">; "<" is escaped so text can't close the tag. */
export const jsonLdHtml = (data: object) => JSON.stringify(data).replace(/</g, '\\u003c');

/** A published bundle by slug or id, or null. */
export async function fetchPublicBundle(idOrSlug: string): Promise<Bundle | null> {
  const port = process.env.PORT || 3000;
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/bundles/${encodeURIComponent(idOrSlug)}`, { next: { revalidate: 300 } });
    if (!res.ok) return null;
    return (await res.json()) as Bundle | null;
  } catch {
    return null;
  }
}

export function bundleMetadata(bundle: Bundle | null): Metadata {
  if (!bundle) return { title: 'Bundle not found', robots: { index: false } };
  const description =
    plainText(bundle.description) || `${bundle.courses.map((c) => c.courseTitle).join(', ')}: ${bundle.courses.length} courses together on catolearning.`;
  const url = `/bundles/${bundle.slug}`;
  const image = bundle.courses[0] && { url: bundle.courses[0].courseThumbnail, alt: bundle.title };
  return {
    title: bundle.title,
    description,
    alternates: { canonical: url },
    openGraph: { type: 'website', siteName: 'catolearning', locale: 'en_IN', url, title: bundle.title, description, ...(image && { images: [image] }) },
    twitter: { card: image ? 'summary_large_image' : 'summary', title: bundle.title, description, ...(image && { images: [image.url] }) },
  };
}
