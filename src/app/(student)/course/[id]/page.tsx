import CourseDetailsView from '@/components/student/views/CourseDetailsView';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CourseDetailsView courseId={id} />;
}
