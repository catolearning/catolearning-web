import EducatorCollectionView from '@/features/educator/views/EducatorCollectionView';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <EducatorCollectionView kind="video" id={id} />;
}
