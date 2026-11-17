import EducatorTestResultsView from '@/features/educator/views/EducatorTestResultsView';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <EducatorTestResultsView testId={id} />;
}
