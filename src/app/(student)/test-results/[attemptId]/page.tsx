import type { Metadata } from 'next';
import ResultView from '@/features/tests/views/ResultView';

export const metadata: Metadata = { title: 'Mock test result', robots: { index: false } };

export default async function Page({ params }: { params: Promise<{ attemptId: string }> }) {
  const { attemptId } = await params;
  return <ResultView attemptId={attemptId} />;
}
