import ChangeView from '@/features/assistant/views/ChangeView';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ChangeView changeId={id} />;
}
