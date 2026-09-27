import CourseEditorView from '@/components/panel/views/CourseEditorView';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CourseEditorView scope="instructor" courseId={id} />;
}
