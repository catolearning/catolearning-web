import type { Metadata } from 'next';
import { courseJsonLd, courseMetadata, fetchPublicCourse, jsonLdHtml } from '@/features/courses';
import CourseDetailsView from '@/features/courses/views/CourseDetailsView';

type Props = { params: Promise<{ id: string }> };

// Each course gets its own title, description and canonical in search results.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  return courseMetadata(await fetchPublicCourse(id), id);
}

export default async function Page({ params }: Props) {
  const { id } = await params;
  const course = await fetchPublicCourse(id);
  return (
    <>
      {course && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(courseJsonLd(course, id)) }} />}
      <CourseDetailsView courseId={id} />
    </>
  );
}
