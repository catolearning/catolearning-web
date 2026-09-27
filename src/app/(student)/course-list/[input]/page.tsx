import CoursesListView from '@/components/student/views/CoursesListView';

// Dynamic segments arrive still percent-encoded ("economics%20optional").
const decode = (segment: string) => {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
};

export default async function CoursesListWithInput({ params }: { params: Promise<{ input: string }> }) {
  const { input } = await params;
  return <CoursesListView input={decode(input)} />;
}
