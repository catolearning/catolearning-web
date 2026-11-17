import MockTestEditorView from '@/features/tests/views/MockTestEditorView';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <MockTestEditorView testId={id} scope="educator" />;
}
