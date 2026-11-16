import CollegeView from '@/features/people/views/CollegeView';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CollegeView collegeId={id} />;
}
