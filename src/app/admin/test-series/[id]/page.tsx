import TestSeriesEditorView from '@/features/tests/views/TestSeriesEditorView';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TestSeriesEditorView seriesId={id} />;
}
