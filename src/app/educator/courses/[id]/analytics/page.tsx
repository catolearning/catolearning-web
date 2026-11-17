import CourseAnalyticsView from '@/features/courses/views/CourseAnalyticsView';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CourseAnalyticsView courseId={id} scope="educator" />;
}
