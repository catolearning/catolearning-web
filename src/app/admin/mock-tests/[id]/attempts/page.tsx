import MockTestAttemptsView from '@/features/tests/views/MockTestAttemptsView';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <MockTestAttemptsView testId={id} />;
}
