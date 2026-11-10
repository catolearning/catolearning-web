import type { Metadata } from 'next';
import ExamInstructionsView from '@/features/tests/views/ExamInstructionsView';

export const metadata: Metadata = { title: 'Mock test instructions', robots: { index: false } };

export default async function Page({ params }: { params: Promise<{ testId: string }> }) {
  const { testId } = await params;
  return <ExamInstructionsView testId={testId} />;
}
