import type { Metadata } from 'next';
import ExamView from '@/features/tests/views/ExamView';

export const metadata: Metadata = { title: 'Mock test', robots: { index: false } };

export default async function Page({ params }: { params: Promise<{ attemptId: string }> }) {
  const { attemptId } = await params;
  return <ExamView attemptId={attemptId} />;
}
