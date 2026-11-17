import EducatorDashboardView from '@/features/educator/views/EducatorDashboardView';

// An admin's read-only look at one educator's panel.
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <EducatorDashboardView as={id} />;
}
