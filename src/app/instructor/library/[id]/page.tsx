import LibraryDetailView from '@/components/panel/views/LibraryDetailView';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <LibraryDetailView scope="instructor" libraryId={id} />;
}
