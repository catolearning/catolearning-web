import type { Metadata } from 'next';
import StudyMaterialView from '@/features/materials/views/StudyMaterialView';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return { title: 'Study material', alternates: { canonical: `/study-materials/${slug}` } };
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  return <StudyMaterialView slug={decodeURIComponent(slug)} />;
}
