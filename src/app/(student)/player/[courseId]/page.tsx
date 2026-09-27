import PlayerView from '@/features/enrollments/views/PlayerView';

export default async function Page({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  return <PlayerView courseId={courseId} />;
}
