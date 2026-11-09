import type { Metadata } from 'next';
import { permanentRedirect } from 'next/navigation';
import { courseJsonLd, courseMetadata, fetchPublicCourse, jsonLdHtml } from '@/features/courses';
import CourseDetailsView from '@/features/courses/views/CourseDetailsView';

type Props = { params: Promise<{ slug: string }> };

// Each course gets its own title, description and canonical in search results.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return courseMetadata(await fetchPublicCourse(slug));
}

// /course/<slug>. Older /course/<id> links move permanently to the slug, so
// shared links and Google's index carry over. Drafts aren't public, so an admin
// previewing one stays on whatever URL they opened.
export default async function Page({ params }: Props) {
  const { slug } = await params;
  const course = await fetchPublicCourse(slug);
  if (course?.slug && course.slug !== decodeURIComponent(slug)) permanentRedirect(`/course/${encodeURIComponent(course.slug)}`);
  return (
    <>
      {course && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(courseJsonLd(course)) }} />}
      <CourseDetailsView courseId={course?._id ?? slug} />
    </>
  );
}
